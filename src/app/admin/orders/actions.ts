"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { cancelOrder, markOrderPaid, refundOrder, shipOrder, updateOrderStatus } from "@/lib/orders";

async function actor() {
  const session = await requireAdmin();
  return session.email;
}

export async function actionShipOrder(orderId: string, carrierCode: string) {
  const who = await actor();
  const trackingNo = await shipOrder(orderId, carrierCode, who);
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
  return { ok: true, trackingNo };
}

export async function actionMarkPaid(orderId: string) {
  const who = await actor();
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return { ok: false, error: "NOT_FOUND" };
  await markOrderPaid(order.number);
  await prisma.orderEvent.create({
    data: { orderId, type: "note", actor: who, message: "后台手动标记已收款" },
  });
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true };
}

export async function actionDeliver(orderId: string) {
  const who = await actor();
  await updateOrderStatus(orderId, "delivered", who, "后台标记已签收");
  await prisma.shipment.updateMany({
    where: { orderId },
    data: { status: "delivered", deliveredAt: new Date() },
  });
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true };
}

export async function actionCancel(orderId: string, reason: string) {
  const who = await actor();
  try {
    await cancelOrder(orderId, who, reason || "后台取消订单");
    revalidatePath(`/admin/orders/${orderId}`);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function actionRefund(orderId: string, amountMinor: number) {
  const who = await actor();
  await refundOrder(orderId, amountMinor, who);
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true };
}

export async function actionAddNote(orderId: string, note: string) {
  const who = await actor();
  if (!note.trim()) return { ok: false };
  await prisma.orderEvent.create({
    data: { orderId, type: "note", actor: who, message: note.trim() },
  });
  await prisma.order.update({ where: { id: orderId }, data: { internalNote: note.trim() } });
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true };
}
