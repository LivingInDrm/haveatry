import { NextResponse } from "next/server";
import { z } from "zod";
import { adminLogin } from "@/lib/auth";

const schema = z.object({ email: z.string().max(160), password: z.string().min(1).max(72) });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });

  const user = await adminLogin(parsed.data.email, parsed.data.password);
  if (!user) return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });

  return NextResponse.json({ ok: true, name: user.name, role: user.role });
}
