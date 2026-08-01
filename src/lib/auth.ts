import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";

const ADMIN_COOKIE = "ht_admin";
const CUSTOMER_COOKIE = "ht_customer";

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) {
    throw new Error("AUTH_SECRET 未配置或过短，请在 .env 中设置（openssl rand -base64 32）");
  }
  return new TextEncoder().encode(s);
}

export type AdminSession = { sub: string; email: string; name: string; role: string };
export type CustomerSession = { sub: string; email: string; name: string };

async function sign(payload: Record<string, unknown>, days: number) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${days}d`)
    .sign(secret());
}

async function verify<T>(token: string): Promise<T | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload as T;
  } catch {
    return null;
  }
}

export function hashPassword(plain: string): string {
  return bcrypt.hashSync(plain, 10);
}

export function checkPassword(plain: string, hash: string): boolean {
  return bcrypt.compareSync(plain, hash);
}

// ------------------------------ 后台 ---------------------------------------

export async function adminLogin(email: string, password: string) {
  const user = await prisma.adminUser.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (!user || !user.active || !checkPassword(password, user.passwordHash)) return null;

  const token = await sign({ sub: user.id, email: user.email, name: user.name, role: user.role }, 7);
  const store = await cookies();
  store.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  await prisma.adminUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  return user;
}

export async function adminLogout() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  return verify<AdminSession>(token);
}

/** 在 Server Component / Route Handler 中要求已登录，未登录抛错由上层跳转 */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) throw new Error("UNAUTHORIZED");
  return session;
}

// ------------------------------ 顾客 ---------------------------------------

export async function customerRegister(args: {
  email: string;
  password: string;
  name: string;
  regionCode: string;
  locale: string;
}) {
  const email = args.email.toLowerCase().trim();
  const existing = await prisma.customer.findUnique({ where: { email } });
  if (existing) return { ok: false as const, reason: "EMAIL_TAKEN" };

  const customer = await prisma.customer.create({
    data: {
      email,
      name: args.name,
      passwordHash: hashPassword(args.password),
      regionCode: args.regionCode,
      locale: args.locale,
    },
  });
  await setCustomerSession(customer.id, customer.email, customer.name);
  return { ok: true as const, customer };
}

export async function customerLogin(email: string, password: string) {
  const customer = await prisma.customer.findUnique({
    where: { email: email.toLowerCase().trim() },
  });
  if (!customer?.passwordHash || !checkPassword(password, customer.passwordHash)) return null;
  await setCustomerSession(customer.id, customer.email, customer.name);
  return customer;
}

async function setCustomerSession(id: string, email: string, name: string) {
  const token = await sign({ sub: id, email, name }, 30);
  const store = await cookies();
  store.set(CUSTOMER_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function customerLogout() {
  const store = await cookies();
  store.delete(CUSTOMER_COOKIE);
}

export async function getCustomerSession(): Promise<CustomerSession | null> {
  const store = await cookies();
  const token = store.get(CUSTOMER_COOKIE)?.value;
  if (!token) return null;
  return verify<CustomerSession>(token);
}
