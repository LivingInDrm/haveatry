import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getGateway } from "@/lib/payments";
import { markOrderPaid } from "@/lib/orders";

/**
 * 收单机构回调入口：/api/payments/webhook/stripe 等。
 * 生产环境务必打开签名校验（Stripe 用 STRIPE_WEBHOOK_SECRET）。
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider } = await params;
  const body = await req.text();
  const headers: Record<string, string> = {};
  req.headers.forEach((v, k) => {
    headers[k] = v;
  });

  const gateway = getGateway(provider);
  const event = await gateway.parseWebhook(body, headers).catch(() => null);
  if (!event) return NextResponse.json({ received: true, ignored: true });

  if (event.status === "succeeded") {
    await markOrderPaid(event.orderNumber, event.externalId);
  } else {
    const order = await prisma.order.findUnique({ where: { number: event.orderNumber } });
    if (order) {
      await prisma.payment.updateMany({
        where: { orderId: order.id, status: "pending" },
        data: { status: "failed" },
      });
      await prisma.orderEvent.create({
        data: { orderId: order.id, type: "note", message: "支付失败回调" },
      });
    }
  }

  return NextResponse.json({ received: true });
}
