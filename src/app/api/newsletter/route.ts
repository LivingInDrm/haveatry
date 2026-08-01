import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isValidEmail } from "@/lib/address";

const schema = z.object({
  email: z.string().max(160),
  regionCode: z.string().max(4),
  locale: z.string().max(5),
});

/** 订阅：写入 Customer 表并打上 subscribed 标记，方便后续做 EDM */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !isValidEmail(parsed.data.email)) {
    return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });
  }
  const email = parsed.data.email.trim().toLowerCase();

  await prisma.customer.upsert({
    where: { email },
    update: { subscribed: true },
    create: {
      email,
      name: email.split("@")[0],
      regionCode: parsed.data.regionCode,
      locale: parsed.data.locale,
      subscribed: true,
    },
  });

  return NextResponse.json({ ok: true });
}
