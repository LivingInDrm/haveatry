"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { LOCALES } from "@/lib/markets";

function num(v: FormDataEntryValue | null, fallback = 0): number {
  const n = Number(String(v ?? "").trim());
  return Number.isFinite(n) ? n : fallback;
}

export async function saveProduct(formData: FormData) {
  await requireAdmin();

  const id = String(formData.get("id") ?? "");
  const slug = String(formData.get("slug") ?? "").trim();
  const sku = String(formData.get("sku") ?? "").trim();
  if (!slug || !sku) throw new Error("slug 与货号必填");

  const data = {
    slug,
    sku,
    nameZh: String(formData.get("nameZh") ?? "").trim(),
    categoryId: String(formData.get("categoryId") ?? ""),
    basePriceCny: Math.round(num(formData.get("basePrice")) * 100),
    costCny: Math.round(num(formData.get("cost")) * 100),
    compareAtCny: Math.round(num(formData.get("compareAt")) * 100),
    weightG: Math.round(num(formData.get("weightG"), 500)),
    lengthCm: Math.round(num(formData.get("lengthCm"), 20)),
    widthCm: Math.round(num(formData.get("widthCm"), 20)),
    heightCm: Math.round(num(formData.get("heightCm"), 10)),
    hsCode: String(formData.get("hsCode") ?? "").trim() || null,
    declaredNameEn: String(formData.get("declaredNameEn") ?? "").trim() || null,
    declaredValueUsd: Math.round(num(formData.get("declaredValueUsd")) * 100),
    colorHex: String(formData.get("colorHex") ?? "#c8b6a6"),
    featured: formData.get("featured") === "on",
    active: formData.get("active") === "on",
  };

  const product = id
    ? await prisma.product.update({ where: { id }, data })
    : await prisma.product.create({
        data: {
          ...data,
          images: { create: [1, 2, 3].map((n) => ({ seed: `${sku}-${n}`, sortOrder: n - 1 })) },
          variants: {
            create: {
              sku: `${sku}-1`,
              optionName: "规格",
              optionNameEn: "Option",
              optionValue: "默认",
              optionValueEn: "Default",
            },
          },
        },
      });

  // 多语言文案
  for (const locale of LOCALES) {
    const name = String(formData.get(`name_${locale}`) ?? "").trim();
    if (!name) {
      await prisma.productTranslation.deleteMany({ where: { productId: product.id, locale } });
      continue;
    }
    const payload = {
      name,
      tagline: String(formData.get(`tagline_${locale}`) ?? "").trim() || null,
      description: String(formData.get(`description_${locale}`) ?? "").trim(),
      highlights: String(formData.get(`highlights_${locale}`) ?? "").trim() || null,
      specs: String(formData.get(`specs_${locale}`) ?? "").trim() || null,
    };
    await prisma.productTranslation.upsert({
      where: { productId_locale: { productId: product.id, locale } },
      update: payload,
      create: { ...payload, productId: product.id, locale },
    });
  }

  // 分市场定价：留空表示按汇率自动换算
  const regions = await prisma.region.findMany();
  for (const r of regions) {
    const raw = String(formData.get(`price_${r.code}`) ?? "").trim();
    const compareRaw = String(formData.get(`compare_${r.code}`) ?? "").trim();
    if (!raw) {
      await prisma.productPrice.deleteMany({ where: { productId: product.id, regionId: r.id } });
      continue;
    }
    const amountMinor = Math.round(Number(raw) * 10 ** r.decimals);
    const compareAtMinor = compareRaw ? Math.round(Number(compareRaw) * 10 ** r.decimals) : 0;
    await prisma.productPrice.upsert({
      where: { productId_regionId: { productId: product.id, regionId: r.id } },
      update: { amountMinor, compareAtMinor },
      create: { productId: product.id, regionId: r.id, amountMinor, compareAtMinor },
    });
  }

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${product.id}`);
  redirect(`/admin/products/${product.id}?saved=1`);
}

export async function toggleProductActive(id: string, active: boolean) {
  await requireAdmin();
  await prisma.product.update({ where: { id }, data: { active } });
  revalidatePath("/admin/products");
}

export async function saveInventory(inventoryId: string, quantity: number) {
  await requireAdmin();
  await prisma.inventory.update({
    where: { id: inventoryId },
    data: { quantity: Math.max(0, Math.round(quantity)) },
  });
  revalidatePath("/admin/inventory");
  return { ok: true };
}

export async function addVariant(productId: string, optionValue: string, optionValueEn: string, priceDelta: number) {
  await requireAdmin();
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { variants: true },
  });
  if (!product) return { ok: false, error: "NOT_FOUND" };

  const variant = await prisma.productVariant.create({
    data: {
      productId,
      sku: `${product.sku}-${product.variants.length + 1}`,
      optionName: product.variants[0]?.optionName ?? "规格",
      optionNameEn: product.variants[0]?.optionNameEn ?? "Option",
      optionValue,
      optionValueEn,
      priceDeltaCny: Math.round(priceDelta * 100),
      sortOrder: product.variants.length,
    },
  });

  // 新 SKU 自动在各仓建库存记录，避免前台显示无货
  const warehouses = await prisma.warehouse.findMany({ where: { active: true } });
  const regions = await prisma.region.findMany();
  for (const w of warehouses) {
    const region = regions.find((r) => r.code === w.country);
    await prisma.inventory.create({
      data: {
        variantId: variant.id,
        warehouseId: w.id,
        regionId: region?.id ?? null,
        quantity: 0,
        lowStockAt: region ? 8 : 30,
      },
    });
  }

  revalidatePath(`/admin/products/${productId}`);
  return { ok: true };
}

export async function deleteVariant(variantId: string, productId: string) {
  await requireAdmin();
  const count = await prisma.productVariant.count({ where: { productId } });
  if (count <= 1) return { ok: false, error: "至少保留一个 SKU" };
  const used = await prisma.orderItem.count({ where: { variantId } });
  if (used > 0) {
    await prisma.productVariant.update({ where: { id: variantId }, data: { active: false } });
  } else {
    await prisma.productVariant.delete({ where: { id: variantId } });
  }
  revalidatePath(`/admin/products/${productId}`);
  return { ok: true };
}
