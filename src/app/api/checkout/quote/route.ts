import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getMarket } from "@/lib/markets";
import { getCart } from "@/lib/cart";
import { getRegion } from "@/lib/catalog";
import { computeTotals } from "@/lib/totals";
import { formatMinor } from "@/lib/money";

const schema = z.object({
  market: z.string(),
  shippingMethodCode: z.string(),
  paymentMethodCode: z.string(),
});

/** 结算页在切换配送/支付方式时调用，保证金额始终由服务端计算 */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });

  const market = getMarket(parsed.data.market);
  if (!market) return NextResponse.json({ error: "BAD_MARKET" }, { status: 400 });

  const region = await getRegion(market.region);
  const cart = await getCart(market.region, market.locale);
  if (cart.lines.length === 0) return NextResponse.json({ error: "EMPTY_CART" }, { status: 400 });

  const [shipping, payment, coupon] = await Promise.all([
    prisma.shippingMethod.findUnique({
      where: { regionId_code: { regionId: region.id, code: parsed.data.shippingMethodCode } },
    }),
    prisma.paymentMethod.findUnique({
      where: { regionId_code: { regionId: region.id, code: parsed.data.paymentMethodCode } },
    }),
    cart.couponCode
      ? prisma.coupon.findUnique({ where: { code: cart.couponCode } })
      : Promise.resolve(null),
  ]);

  const cod = payment?.code === "cod";
  const totals = computeTotals({ region, items: cart.lines, shipping, coupon, cod });
  const fmt = (n: number) => formatMinor(n, region.money);

  const codBlocked = cod && region.codMaxMinor > 0 && totals.totalMinor > region.codMaxMinor;

  return NextResponse.json({
    totals,
    codBlocked,
    codMaxLabel: region.codMaxMinor > 0 ? fmt(region.codMaxMinor) : null,
    labels: {
      subtotal: fmt(totals.subtotalMinor),
      discount: fmt(totals.discountMinor),
      shipping: totals.shippingMinor === 0 ? null : fmt(totals.shippingMinor),
      tax: fmt(totals.taxMinor),
      codFee: fmt(totals.codFeeMinor),
      total: fmt(totals.totalMinor),
    },
  });
}
