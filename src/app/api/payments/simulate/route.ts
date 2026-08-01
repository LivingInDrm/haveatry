import { NextResponse } from "next/server";
import { z } from "zod";
import { markOrderPaid } from "@/lib/orders";
import { isDemoPayments } from "@/lib/payments";

const schema = z.object({ orderNumber: z.string().min(4).max(40) });

/**
 * 演示用：模拟收单机构回调，把订单标记为已支付。
 * 一旦配置了真实网关（STRIPE_SECRET_KEY 等），此接口自动关闭。
 */
export async function POST(req: Request) {
  if (!isDemoPayments()) {
    return NextResponse.json({ error: "DISABLED_IN_PRODUCTION" }, { status: 403 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });

  const order = await markOrderPaid(parsed.data.orderNumber);
  if (!order) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

  return NextResponse.json({ ok: true, status: order.status });
}
