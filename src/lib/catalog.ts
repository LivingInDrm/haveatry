import { cache } from "react";
import { prisma } from "@/lib/db";
import { charmPrice, cnyToMinor, type MoneyFormat } from "@/lib/money";
import type { Locale, RegionCode } from "@/lib/markets";
import type { Prisma, Region } from "@prisma/client";

export type RegionView = Region & { money: MoneyFormat };

export function toMoneyFormat(region: Region): MoneyFormat {
  return {
    currency: region.currency,
    symbol: region.symbol,
    decimals: region.decimals,
    symbolPrefix: region.symbolPrefix,
    thousandSep: region.thousandSep,
    decimalSep: region.decimalSep,
  };
}

export const getRegion = cache(async (code: RegionCode | string): Promise<RegionView> => {
  const region = await prisma.region.findUnique({ where: { code: code.toUpperCase() } });
  if (!region) throw new Error(`Region ${code} not configured. Run: npm run db:seed`);
  return { ...region, money: toMoneyFormat(region) };
});

export const listRegions = cache(async () => {
  return prisma.region.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
});

// ------------------------------- 定价 -------------------------------------

type PricedProduct = {
  basePriceCny: number;
  compareAtCny: number;
  prices?: { regionId: string; amountMinor: number; compareAtMinor: number }[];
};

/**
 * 区域售价解析顺序：
 * 1. ProductPrice 里的人工定价（商家在后台按市场定价，最优先）
 * 2. 基准人民币价 × 汇率 → 心理定价取整
 */
export function resolvePrice(product: PricedProduct, region: RegionView) {
  const override = product.prices?.find((p) => p.regionId === region.id);
  if (override) {
    return { amountMinor: override.amountMinor, compareAtMinor: override.compareAtMinor };
  }
  const amountMinor = charmPrice(
    cnyToMinor(product.basePriceCny, region.fxRate, region.decimals),
    region.decimals,
  );
  const compareAtMinor =
    product.compareAtCny > 0
      ? charmPrice(cnyToMinor(product.compareAtCny, region.fxRate, region.decimals), region.decimals)
      : 0;
  return { amountMinor, compareAtMinor };
}

// ---------------------------- 多语言取值 -----------------------------------

type Translated = { locale: string; name: string } & Record<string, unknown>;

export function pickTranslation<T extends Translated>(
  translations: T[],
  locale: Locale,
  fallbackName: string,
): T {
  const hit = translations.find((t) => t.locale === locale);
  if (hit) return hit;
  const en = translations.find((t) => t.locale === "en");
  if (en) return en;
  return (translations[0] ?? { locale, name: fallbackName }) as T;
}

// ---------------------------- 查询封装 -------------------------------------

const cardSelect = {
  id: true,
  slug: true,
  sku: true,
  nameZh: true,
  colorHex: true,
  basePriceCny: true,
  compareAtCny: true,
  soldCount: true,
  ratingSum: true,
  ratingCount: true,
  featured: true,
  createdAt: true,
  categoryId: true,
  category: { select: { slug: true } },
  prices: { select: { regionId: true, amountMinor: true, compareAtMinor: true } },
  images: { select: { seed: true, url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
  translations: { select: { locale: true, name: true, tagline: true } },
} satisfies Prisma.ProductSelect;

export type ProductCard = {
  id: string;
  slug: string;
  sku: string;
  name: string;
  tagline: string | null;
  categorySlug: string;
  colorHex: string;
  imageSeed: string;
  imageUrl: string | null;
  amountMinor: number;
  compareAtMinor: number;
  soldCount: number;
  rating: number;
  ratingCount: number;
};

type RawCard = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

export function toCard(p: RawCard, region: RegionView, locale: Locale): ProductCard {
  const tr = pickTranslation(p.translations, locale, p.nameZh);
  const { amountMinor, compareAtMinor } = resolvePrice(p, region);
  return {
    id: p.id,
    slug: p.slug,
    sku: p.sku,
    name: tr.name,
    tagline: (tr as { tagline?: string | null }).tagline ?? null,
    categorySlug: p.category.slug,
    colorHex: p.colorHex,
    imageSeed: p.images[0]?.seed ?? "1",
    imageUrl: p.images[0]?.url ?? null,
    amountMinor,
    compareAtMinor,
    soldCount: p.soldCount,
    rating: p.ratingCount ? p.ratingSum / p.ratingCount : 0,
    ratingCount: p.ratingCount,
  };
}

export type SortKey = "popular" | "newest" | "price_asc" | "price_desc";

export async function listProducts(opts: {
  region: RegionView;
  locale: Locale;
  categorySlug?: string;
  q?: string;
  featured?: boolean;
  sort?: SortKey;
  take?: number;
  skip?: number;
}): Promise<{ items: ProductCard[]; total: number }> {
  const { region, locale, categorySlug, q, featured, sort = "popular", take = 24, skip = 0 } = opts;

  const where: Prisma.ProductWhereInput = { active: true };
  if (categorySlug) where.category = { slug: categorySlug };
  if (featured) where.featured = true;
  if (q && q.trim()) {
    const term = q.trim();
    where.OR = [
      { nameZh: { contains: term } },
      { sku: { contains: term } },
      { translations: { some: { name: { contains: term } } } },
      { translations: { some: { tagline: { contains: term } } } },
      { translations: { some: { description: { contains: term } } } },
    ];
  }

  // 价格排序需要在应用层做：区域价可能来自覆盖表也可能来自汇率换算。
  const dbSort: Prisma.ProductOrderByWithRelationInput[] =
    sort === "newest"
      ? [{ createdAt: "desc" }]
      : [{ featured: "desc" }, { soldCount: "desc" }, { sortOrder: "asc" }];

  const priceSort = sort === "price_asc" || sort === "price_desc";

  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      select: cardSelect,
      orderBy: dbSort,
      ...(priceSort ? {} : { take, skip }),
    }),
    prisma.product.count({ where }),
  ]);

  let items = rows.map((r) => toCard(r, region, locale));
  if (priceSort) {
    items.sort((a, b) =>
      sort === "price_asc" ? a.amountMinor - b.amountMinor : b.amountMinor - a.amountMinor,
    );
    items = items.slice(skip, skip + take);
  }
  return { items, total };
}

export async function getProductDetail(slug: string) {
  return prisma.product.findFirst({
    where: { slug, active: true },
    include: {
      category: { include: { translations: true } },
      translations: true,
      images: { orderBy: { sortOrder: "asc" } },
      prices: true,
      variants: {
        where: { active: true },
        orderBy: { sortOrder: "asc" },
        include: { inventory: true },
      },
      reviews: { where: { approved: true }, orderBy: { createdAt: "desc" }, take: 8 },
    },
  });
}

export const listCategories = cache(async () => {
  return prisma.category.findMany({
    where: { active: true },
    orderBy: { sortOrder: "asc" },
    include: { translations: true, _count: { select: { products: true } } },
  });
});

/** 某个变体在指定区域的可售库存 */
export function availableQty(
  inventory: { quantity: number; reserved: number; regionId: string | null }[],
  regionId: string,
): number {
  return inventory
    .filter((i) => i.regionId === null || i.regionId === regionId)
    .reduce((sum, i) => sum + Math.max(0, i.quantity - i.reserved), 0);
}
