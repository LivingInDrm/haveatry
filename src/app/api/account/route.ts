import { NextResponse } from "next/server";
import { z } from "zod";
import { getMarket } from "@/lib/markets";
import { customerLogin, customerLogout, customerRegister } from "@/lib/auth";
import { isValidEmail } from "@/lib/address";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("login"),
    email: z.string().max(160),
    password: z.string().min(6).max(72),
  }),
  z.object({
    action: z.literal("register"),
    market: z.string(),
    name: z.string().min(1).max(80),
    email: z.string().max(160),
    password: z.string().min(6).max(72),
  }),
  z.object({ action: z.literal("logout") }),
]);

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });
  const body = parsed.data;

  if (body.action === "logout") {
    await customerLogout();
    return NextResponse.json({ ok: true });
  }

  if (!isValidEmail(body.email)) {
    return NextResponse.json({ error: "INVALID_EMAIL" }, { status: 400 });
  }

  if (body.action === "login") {
    const customer = await customerLogin(body.email, body.password);
    if (!customer) return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });
    return NextResponse.json({ ok: true });
  }

  const market = getMarket(body.market);
  if (!market) return NextResponse.json({ error: "BAD_MARKET" }, { status: 400 });

  const result = await customerRegister({
    email: body.email,
    password: body.password,
    name: body.name,
    regionCode: market.region,
    locale: market.locale,
  });
  if (!result.ok) return NextResponse.json({ error: result.reason }, { status: 409 });
  return NextResponse.json({ ok: true });
}
