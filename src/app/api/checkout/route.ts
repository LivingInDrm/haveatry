import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { getMarket } from "@/lib/markets";
import { CART_COOKIE } from "@/lib/cart";
import { createOrder, CheckoutError } from "@/lib/orders";
import { isValidEmail, isValidPhone, normalizePhone } from "@/lib/address";

const schema = z.object({
  market: z.string(),
  email: z.string().min(3).max(160),
  phone: z.string().min(6).max(30),
  name: z.string().min(1).max(80),
  taxId: z.string().max(40).optional(),
  line1: z.string().min(3).max(160),
  line2: z.string().max(160).optional(),
  city: z.string().min(1).max(80),
  state: z.string().max(80).optional(),
  postal: z.string().min(3).max(12),
  shippingMethodCode: z.string().min(1),
  paymentMethodCode: z.string().min(1),
  note: z.string().max(500).optional(),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "BAD_REQUEST", detail: parsed.error.issues }, { status: 400 });
  }
  const body = parsed.data;

  const market = getMarket(body.market);
  if (!market) return NextResponse.json({ error: "BAD_MARKET" }, { status: 400 });

  if (!isValidEmail(body.email)) {
    return NextResponse.json({ error: "INVALID_EMAIL" }, { status: 400 });
  }
  if (!isValidPhone(body.phone, market.region)) {
    return NextResponse.json({ error: "INVALID_PHONE" }, { status: 400 });
  }

  const store = await cookies();
  const cartToken = store.get(CART_COOKIE)?.value;
  if (!cartToken) return NextResponse.json({ error: "EMPTY_CART" }, { status: 400 });

  const origin = new URL(req.url).origin;

  try {
    const { order, isCod } = await createOrder({
      regionCode: market.region,
      locale: market.locale,
      cartToken,
      email: body.email.trim().toLowerCase(),
      phone: normalizePhone(body.phone, market.region),
      name: body.name.trim(),
      taxId: body.taxId,
      line1: body.line1.trim(),
      line2: body.line2,
      city: body.city.trim(),
      state: body.state,
      postal: body.postal.trim(),
      shippingMethodCode: body.shippingMethodCode,
      paymentMethodCode: body.paymentMethodCode,
      note: body.note,
      returnUrl: `${origin}/${market.slug}/order/{number}`,
    });

    return NextResponse.json({
      ok: true,
      orderNumber: order.number,
      redirectUrl: `/${market.slug}/order/${order.number}`,
      isCod,
    });
  } catch (e) {
    if (e instanceof CheckoutError) {
      return NextResponse.json({ error: e.code, detail: e.message }, { status: 400 });
    }
    console.error("[checkout]", e);
    return NextResponse.json({ error: "SERVER_ERROR" }, { status: 500 });
  }
}
