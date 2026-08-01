import { NextResponse } from "next/server";
import { z } from "zod";
import { getMarket } from "@/lib/markets";
import { addToCart, applyCoupon, getCart, removeLine, setLineQuantity } from "@/lib/cart";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add"),
    market: z.string(),
    variantId: z.string().min(1),
    quantity: z.number().int().min(1).max(50),
  }),
  z.object({
    action: z.literal("update"),
    market: z.string(),
    itemId: z.string().min(1),
    quantity: z.number().int().min(0).max(50),
  }),
  z.object({ action: z.literal("remove"), market: z.string(), itemId: z.string().min(1) }),
  z.object({ action: z.literal("coupon"), market: z.string(), code: z.string().max(40) }),
]);

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });
  }
  const body = parsed.data;
  const market = getMarket(body.market);
  if (!market) return NextResponse.json({ error: "BAD_MARKET" }, { status: 400 });

  try {
    let couponResult: { ok: boolean; reason?: string } | null = null;

    switch (body.action) {
      case "add":
        await addToCart({
          regionCode: market.region,
          locale: market.locale,
          variantId: body.variantId,
          quantity: body.quantity,
        });
        break;
      case "update":
        await setLineQuantity(body.itemId, body.quantity);
        break;
      case "remove":
        await removeLine(body.itemId);
        break;
      case "coupon":
        couponResult = await applyCoupon(body.code, market.region);
        break;
    }

    const cart = await getCart(market.region, market.locale);
    return NextResponse.json({
      ok: true,
      count: cart.count,
      totals: cart.totals,
      couponCode: cart.couponCode,
      ...(couponResult && !couponResult.ok ? { couponError: couponResult.reason } : {}),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "ERROR";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const market = getMarket(searchParams.get("market") ?? undefined);
  if (!market) return NextResponse.json({ error: "BAD_MARKET" }, { status: 400 });
  const cart = await getCart(market.region, market.locale);
  return NextResponse.json({ count: cart.count, lines: cart.lines, totals: cart.totals });
}
