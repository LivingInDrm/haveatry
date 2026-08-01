"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

function num(v: FormDataEntryValue | null, fallback = 0): number {
  const n = Number(String(v ?? "").trim());
  return Number.isFinite(n) ? n : fallback;
}

export async function saveRegion(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const decimals = Math.round(num(formData.get("decimals"), 2));

  await prisma.region.update({
    where: { id },
    data: {
      fxRate: num(formData.get("fxRate"), 1),
      taxRate: num(formData.get("taxRate")) / 100,
      taxName: String(formData.get("taxName") ?? "Tax").trim(),
      taxInclusive: formData.get("taxInclusive") === "on",
      freeShippingMinor: Math.round(num(formData.get("freeShipping")) * 10 ** decimals),
      codEnabled: formData.get("codEnabled") === "on",
      codFeeMinor: Math.round(num(formData.get("codFee")) * 10 ** decimals),
      codMaxMinor: Math.round(num(formData.get("codMax")) * 10 ** decimals),
      supportPhone: String(formData.get("supportPhone") ?? "").trim() || null,
      supportChannel: String(formData.get("supportChannel") ?? "").trim() || null,
      active: formData.get("active") === "on",
    },
  });
  revalidatePath("/admin/regions");
}

export async function saveShippingMethod(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const method = await prisma.shippingMethod.findUnique({
    where: { id },
    include: { region: true },
  });
  if (!method) return;
  const d = method.region.decimals;

  await prisma.shippingMethod.update({
    where: { id },
    data: {
      nameZh: String(formData.get("nameZh") ?? method.nameZh).trim(),
      nameEn: String(formData.get("nameEn") ?? method.nameEn).trim(),
      carrierCode: String(formData.get("carrierCode") ?? method.carrierCode),
      baseMinor: Math.round(num(formData.get("base")) * 10 ** d),
      perHalfKgMinor: Math.round(num(formData.get("perHalfKg")) * 10 ** d),
      freeOverMinor: Math.round(num(formData.get("freeOver")) * 10 ** d),
      minDays: Math.round(num(formData.get("minDays"), 3)),
      maxDays: Math.round(num(formData.get("maxDays"), 8)),
      codSupported: formData.get("codSupported") === "on",
      active: formData.get("active") === "on",
    },
  });
  revalidatePath("/admin/shipping");
}

export async function togglePaymentMethod(id: string, active: boolean) {
  await requireAdmin();
  await prisma.paymentMethod.update({ where: { id }, data: { active } });
  revalidatePath("/admin/payments");
  return { ok: true };
}

export async function savePaymentMethod(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  await prisma.paymentMethod.update({
    where: { id },
    data: {
      nameZh: String(formData.get("nameZh") ?? "").trim(),
      nameEn: String(formData.get("nameEn") ?? "").trim(),
      provider: String(formData.get("provider") ?? "mock").trim(),
      flow: String(formData.get("flow") ?? "redirect").trim(),
      feeBps: Math.round(num(formData.get("feeBps"))),
      hintEn: String(formData.get("hintEn") ?? "").trim() || null,
      active: formData.get("active") === "on",
    },
  });
  revalidatePath("/admin/payments");
}

export async function saveCoupon(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  if (!code) return;

  const data = {
    code,
    type: String(formData.get("type") ?? "percent"),
    value: Math.round(
      String(formData.get("type")) === "percent"
        ? num(formData.get("value"))
        : num(formData.get("value")) * 100,
    ),
    minSubtotalCny: Math.round(num(formData.get("minSubtotal")) * 100),
    maxDiscountCny: Math.round(num(formData.get("maxDiscount")) * 100),
    usageLimit: Math.round(num(formData.get("usageLimit"))),
    perCustomer: Math.round(num(formData.get("perCustomer"), 1)),
    active: formData.get("active") === "on",
    endsAt: String(formData.get("endsAt") ?? "").trim()
      ? new Date(String(formData.get("endsAt")))
      : null,
  };

  const coupon = id
    ? await prisma.coupon.update({ where: { id }, data })
    : await prisma.coupon.create({ data });

  const regions = await prisma.region.findMany();
  await prisma.couponRegion.deleteMany({ where: { couponId: coupon.id } });
  for (const r of regions) {
    if (formData.get(`region_${r.code}`) === "on") {
      await prisma.couponRegion.create({ data: { couponId: coupon.id, regionId: r.id } });
    }
  }

  revalidatePath("/admin/coupons");
}

export async function deleteCoupon(id: string) {
  await requireAdmin();
  await prisma.couponRegion.deleteMany({ where: { couponId: id } });
  await prisma.coupon.delete({ where: { id } });
  revalidatePath("/admin/coupons");
  return { ok: true };
}

export async function saveSetting(formData: FormData) {
  await requireAdmin();
  for (const key of ["store.name", "store.email", "store.newsletterDiscount"]) {
    const value = String(formData.get(key) ?? "").trim();
    await prisma.setting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }
  revalidatePath("/admin/settings");
}
