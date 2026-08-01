import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { getRegion, resolvePrice, pickTranslation, type RegionView } from "@/lib/catalog";
import { computeTotals, type Totals } from "@/lib/totals";
import type { Locale, RegionCode } from "@/lib/markets";

export const CART_COOKIE = "ht_cart";

export type CartLine = {
  id: string;
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  variantLabel: string;
  sku: string;
  categorySlug: string;
  colorHex: string;
  imageSeed: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
  weightG: number;
  maxQty: number;
};

export type CartView = {
  id: string | null;
  lines: CartLine[];
  count: number;
  couponCode: string | null;
  totals: Totals;
  region: RegionView;
};

async function readToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(CART_COOKIE)?.value ?? null;
}

/** 只读场景使用：不会创建购物车，因此可在 Server Component 中安全调用。 */
export async function getCart(regionCode: RegionCode, locale: Locale): Promise<CartView> {
  const region = await getRegion(regionCode);
  const token = await readToken();
  if (!token) return emptyCart(region);

  const cart = await prisma.cart.findUnique({
    where: { token },
    include: {
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          product: {
            include: {
              category: { select: { slug: true } },
              translations: true,
              images: { orderBy: { sortOrder: "asc" }, take: 1 },
            },
          },
          variant: { include: { inventory: true } },
        },
      },
    },
  });
  if (!cart || cart.regionId !== region.id) return emptyCart(region);

  const lines: CartLine[] = cart.items.map((item) => {
    const tr = pickTranslation(item.product.translations, locale, item.product.nameZh);
    const maxQty = item.variant.inventory
      .filter((i) => i.regionId === null || i.regionId === region.id)
      .reduce((s, i) => s + Math.max(0, i.quantity - i.reserved), 0);
    return {
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      slug: item.product.slug,
      name: tr.name,
      variantLabel: item.variant.optionValueEn,
      sku: item.variant.sku,
      categorySlug: item.product.category.slug,
      colorHex: item.product.colorHex,
      imageSeed: item.product.images[0]?.seed ?? "1",
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor,
      lineTotalMinor: item.unitPriceMinor * item.quantity,
      weightG: item.product.weightG + item.variant.weightG,
      maxQty,
    };
  });

  const coupon = cart.couponCode
    ? await prisma.coupon.findUnique({
        where: { code: cart.couponCode },
        include: { regions: true },
      })
    : null;

  const couponValid =
    coupon && (coupon.regions.length === 0 || coupon.regions.some((r) => r.regionId === region.id))
      ? coupon
      : null;

  const totals = computeTotals({ region, items: lines, coupon: couponValid });

  return {
    id: cart.id,
    lines,
    count: lines.reduce((s, l) => s + l.quantity, 0),
    couponCode: couponValid ? cart.couponCode : null,
    totals,
    region,
  };
}

function emptyCart(region: RegionView): CartView {
  return {
    id: null,
    lines: [],
    count: 0,
    couponCode: null,
    totals: computeTotals({ region, items: [] }),
    region,
  };
}

/** 写入场景使用（Route Handler / Server Action）：不存在时创建并下发 cookie。 */
export async function getOrCreateCart(regionCode: RegionCode, locale: Locale) {
  const region = await getRegion(regionCode);
  const store = await cookies();
  const token = store.get(CART_COOKIE)?.value;

  if (token) {
    const existing = await prisma.cart.findUnique({ where: { token } });
    if (existing) {
      if (existing.regionId !== region.id) {
        // 切换国家：清空购物车，因为币种与价格都变了
        await prisma.cartItem.deleteMany({ where: { cartId: existing.id } });
        return prisma.cart.update({
          where: { id: existing.id },
          data: { regionId: region.id, locale, couponCode: null },
        });
      }
      if (existing.locale !== locale) {
        return prisma.cart.update({ where: { id: existing.id }, data: { locale } });
      }
      return existing;
    }
  }

  const newToken = crypto.randomUUID();
  const cart = await prisma.cart.create({
    data: { token: newToken, regionId: region.id, locale },
  });
  store.set(CART_COOKIE, newToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return cart;
}

export async function addToCart(args: {
  regionCode: RegionCode;
  locale: Locale;
  variantId: string;
  quantity: number;
}) {
  const region = await getRegion(args.regionCode);
  const cart = await getOrCreateCart(args.regionCode, args.locale);

  const variant = await prisma.productVariant.findUnique({
    where: { id: args.variantId },
    include: { product: { include: { prices: true } }, inventory: true },
  });
  if (!variant || !variant.active || !variant.product.active) {
    throw new Error("VARIANT_NOT_FOUND");
  }

  const stock = variant.inventory
    .filter((i) => i.regionId === null || i.regionId === region.id)
    .reduce((s, i) => s + Math.max(0, i.quantity - i.reserved), 0);

  const base = resolvePrice(variant.product, region);
  const deltaMinor = Math.round(
    (variant.priceDeltaCny / 100) * region.fxRate * 10 ** region.decimals,
  );
  const unitPriceMinor = Math.max(0, base.amountMinor + deltaMinor);

  const existing = await prisma.cartItem.findUnique({
    where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } },
  });

  const desired = (existing?.quantity ?? 0) + args.quantity;
  const quantity = Math.max(1, Math.min(desired, Math.max(1, stock)));

  if (existing) {
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity, unitPriceMinor },
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId: variant.productId,
        variantId: variant.id,
        quantity,
        unitPriceMinor,
      },
    });
  }
  await prisma.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
  return { ok: true, clamped: desired > quantity, stock };
}

export async function setLineQuantity(itemId: string, quantity: number) {
  const token = await readToken();
  if (!token) throw new Error("NO_CART");
  const cart = await prisma.cart.findUnique({ where: { token } });
  if (!cart) throw new Error("NO_CART");

  if (quantity <= 0) {
    await prisma.cartItem.deleteMany({ where: { id: itemId, cartId: cart.id } });
    return;
  }
  await prisma.cartItem.updateMany({
    where: { id: itemId, cartId: cart.id },
    data: { quantity },
  });
}

export async function removeLine(itemId: string) {
  const token = await readToken();
  if (!token) return;
  const cart = await prisma.cart.findUnique({ where: { token } });
  if (!cart) return;
  await prisma.cartItem.deleteMany({ where: { id: itemId, cartId: cart.id } });
}

export async function applyCoupon(code: string, regionCode: RegionCode) {
  const token = await readToken();
  if (!token) return { ok: false as const, reason: "NO_CART" };
  const cart = await prisma.cart.findUnique({ where: { token } });
  if (!cart) return { ok: false as const, reason: "NO_CART" };

  const region = await getRegion(regionCode);
  const normalized = code.trim().toUpperCase();

  if (!normalized) {
    await prisma.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
    return { ok: true as const, code: null };
  }

  const coupon = await prisma.coupon.findUnique({
    where: { code: normalized },
    include: { regions: true },
  });
  const valid =
    coupon &&
    coupon.active &&
    (coupon.regions.length === 0 || coupon.regions.some((r) => r.regionId === region.id)) &&
    (!coupon.endsAt || coupon.endsAt > new Date()) &&
    (coupon.usageLimit === 0 || coupon.usedCount < coupon.usageLimit);

  if (!valid) return { ok: false as const, reason: "INVALID" };

  await prisma.cart.update({ where: { id: cart.id }, data: { couponCode: normalized } });
  return { ok: true as const, code: normalized };
}

export async function clearCart() {
  const token = await readToken();
  if (!token) return;
  const cart = await prisma.cart.findUnique({ where: { token } });
  if (!cart) return;
  await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  await prisma.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
}
