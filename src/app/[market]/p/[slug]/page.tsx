import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Truck, ShieldCheck, RotateCcw, Banknote } from "lucide-react";
import { prisma } from "@/lib/db";
import {
  availableQty,
  getProductDetail,
  listProducts,
  pickTranslation,
  resolvePrice,
} from "@/lib/catalog";
import { loadStore, imageUrl } from "@/lib/storefront";
import { AddToCart, type VariantOption } from "@/components/AddToCart";
import { ProductCard } from "@/components/ProductCard";
import { Stars } from "@/components/Stars";
import { REGION_META } from "@/lib/markets";
import { formatMinor } from "@/lib/money";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ market: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { market: marketSlug, slug } = await params;
  const store = await loadStore(marketSlug);
  const product = await getProductDetail(slug);
  if (!product) return {};

  const tr = pickTranslation(product.translations, store.market.locale, product.nameZh);
  const t = tr as { seoTitle?: string | null; seoDesc?: string | null; tagline?: string | null };
  return {
    title: t.seoTitle || tr.name,
    description: t.seoDesc || t.tagline || undefined,
    alternates: { canonical: `/${store.market.slug}/p/${slug}` },
    openGraph: {
      title: tr.name,
      description: t.tagline ?? undefined,
      images: [
        imageUrl({
          url: product.images[0]?.url,
          kind: product.category.slug,
          seed: product.images[0]?.seed ?? "1",
          color: product.colorHex,
          size: 1200,
        }),
      ],
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const { market: marketSlug, slug } = await params;
  const store = await loadStore(marketSlug);
  const { market, region, t, fmt, href } = store;

  const product = await getProductDetail(slug);
  if (!product) notFound();

  const tr = pickTranslation(product.translations, market.locale, product.nameZh);
  const extra = tr as unknown as {
    tagline?: string | null;
    description: string;
    highlights?: string | null;
    specs?: string | null;
  };
  const base = resolvePrice(product, region);

  const variants: VariantOption[] = product.variants.map((v) => {
    const deltaMinor = Math.round((v.priceDeltaCny / 100) * region.fxRate * 10 ** region.decimals);
    return {
      id: v.id,
      label: v.optionValueEn,
      priceLabel: fmt(base.amountMinor + deltaMinor),
      stock: availableQty(v.inventory, region.id),
    };
  });

  const inStock = variants.some((v) => v.stock > 0);
  const discount =
    base.compareAtMinor > base.amountMinor
      ? Math.round(((base.compareAtMinor - base.amountMinor) / base.compareAtMinor) * 100)
      : 0;

  const [shipping, paymentMethods, related] = await Promise.all([
    prisma.shippingMethod.findFirst({
      where: { regionId: region.id, active: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.paymentMethod.findMany({
      where: { regionId: region.id, active: true },
      orderBy: { sortOrder: "asc" },
    }),
    listProducts({
      region,
      locale: market.locale,
      categorySlug: product.category.slug,
      take: 5,
    }),
  ]);

  const specs: { k: string; v: string }[] = extra.specs ? JSON.parse(extra.specs) : [];
  const highlights = (extra.highlights ?? "").split("\n").filter(Boolean);
  const rating = product.ratingCount ? product.ratingSum / product.ratingCount : 0;
  const categoryName = pickTranslation(
    product.category.translations,
    market.locale,
    product.category.nameZh,
  ).name;

  const jsonLd = {
    "@context": "https://schema.org/",
    "@type": "Product",
    name: tr.name,
    description: extra.description,
    sku: product.sku,
    brand: { "@type": "Brand", name: process.env.NEXT_PUBLIC_SITE_NAME || "Nestora" },
    offers: {
      "@type": "Offer",
      priceCurrency: region.currency,
      price: (base.amountMinor / 10 ** region.decimals).toFixed(region.decimals),
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
    ...(product.ratingCount > 0 && {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: rating.toFixed(1),
        reviewCount: product.ratingCount,
      },
    }),
  };

  return (
    <div className="container-x py-8 lg:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav className="mb-5 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-500">
        <Link href={href("")} className="hover:text-ink-900">
          {t("nav.home")}
        </Link>
        <span>/</span>
        <Link href={href(`/c/${product.category.slug}`)} className="hover:text-ink-900">
          {categoryName}
        </Link>
        <span>/</span>
        <span className="truncate text-ink-900">{tr.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        {/* ------------------------------------------------------- 图集 */}
        <div>
          <div className="overflow-hidden rounded-3xl bg-clay-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl({
                url: product.images[0]?.url,
                kind: product.category.slug,
                seed: product.images[0]?.seed ?? "1",
                color: product.colorHex,
                size: 900,
              })}
              alt={tr.name}
              width={900}
              height={900}
              fetchPriority="high"
              className="aspect-square w-full object-cover"
            />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3">
            {product.images.slice(1, 4).map((img) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={img.id}
                src={imageUrl({
                  url: img.url,
                  kind: product.category.slug,
                  seed: img.seed,
                  color: product.colorHex,
                  size: 320,
                })}
                alt={img.alt || tr.name}
                width={320}
                height={320}
                loading="lazy"
                className="aspect-square w-full rounded-2xl bg-clay-100 object-cover"
              />
            ))}
          </div>
        </div>

        {/* ------------------------------------------------------- 信息 */}
        <div>
          <h1 className="font-display text-[30px] leading-tight tracking-tight sm:text-[34px]">
            {tr.name}
          </h1>
          {extra.tagline && <p className="mt-2 text-[15.5px] text-ink-500">{extra.tagline}</p>}

          <div className="mt-3 flex flex-wrap items-center gap-3 text-[13px] text-ink-500">
            {product.ratingCount > 0 && (
              <span className="flex items-center gap-1.5">
                <Stars rating={rating} />
                {rating.toFixed(1)} ({product.ratingCount})
              </span>
            )}
            <span>{t("product.sold", { n: product.soldCount })}</span>
            <span>
              {t("product.sku")}: {product.sku}
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-baseline gap-3">
            <span className="text-[32px] font-semibold tracking-tight">{fmt(base.amountMinor)}</span>
            {discount > 0 && (
              <>
                <span className="text-[17px] text-ink-500 line-through">
                  {fmt(base.compareAtMinor)}
                </span>
                <span className="chip bg-[#b5442f] text-white">
                  {t("product.save", { pct: discount })}
                </span>
              </>
            )}
          </div>
          <p className="mt-1 text-[12.5px] text-ink-500">
            {region.taxInclusive
              ? t("checkout.tax", { name: region.taxName })
              : t("checkout.taxExcluded", { name: region.taxName })}
          </p>

          <div className="mt-7">
            <AddToCart
              marketSlug={market.slug}
              optionName={
                market.locale === "zh"
                  ? (product.variants[0]?.optionName ?? "规格")
                  : (product.variants[0]?.optionNameEn ?? "Option")
              }
              variants={variants}
              labels={{
                add: t("product.addToCart"),
                adding: t("product.adding"),
                added: t("product.added"),
                buyNow: t("product.buyNow"),
                outOfStock: t("product.outOfStock"),
                quantity: t("product.quantity"),
                lowStock: t("product.lowStock", { n: "{n}" }),
                error: t("common.error"),
              }}
            />
          </div>

          {/* 配送与保障 */}
          <ul className="mt-7 space-y-2.5 rounded-2xl border border-clay-200 bg-white p-5 text-[13.5px]">
            <li className="flex items-start gap-2.5">
              <Truck size={17} className="mt-0.5 shrink-0 text-moss-600" strokeWidth={1.75} />
              <span>
                {t("product.deliveryEstimate", {
                  range: t("checkout.days", { min: shipping?.minDays ?? 3, max: shipping?.maxDays ?? 8 }),
                })}
                {region.freeShippingMinor > 0 && (
                  <span className="text-ink-500">
                    {" · "}
                    {t("product.freeShippingOver", { amount: fmt(region.freeShippingMinor) })}
                  </span>
                )}
              </span>
            </li>
            {region.codEnabled && (
              <li className="flex items-start gap-2.5">
                <Banknote size={17} className="mt-0.5 shrink-0 text-moss-600" strokeWidth={1.75} />
                <span>{t("product.codAvailable")}</span>
              </li>
            )}
            <li className="flex items-start gap-2.5">
              <RotateCcw size={17} className="mt-0.5 shrink-0 text-moss-600" strokeWidth={1.75} />
              <span>
                {t("usp.returns")} · {t("usp.returnsBody")}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck size={17} className="mt-0.5 shrink-0 text-moss-600" strokeWidth={1.75} />
              <span className="flex flex-wrap gap-1.5">
                {paymentMethods.slice(0, 4).map((m) => (
                  <span key={m.id} className="chip bg-clay-100 text-ink-700">
                    <span aria-hidden>{m.icon}</span> {m.nameEn}
                  </span>
                ))}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* ------------------------------------------------------- 详情区 */}
      <div className="mt-14 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="font-display text-[22px]">{t("product.description")}</h2>
          <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-ink-700">
            {extra.description.split("\n").filter(Boolean).map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>

          {highlights.length > 0 && (
            <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {highlights.map((h, i) => (
                <li key={i} className="flex items-start gap-2 rounded-xl bg-white p-3.5 text-[14px]">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-moss-400" />
                  {h}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="font-display text-[22px]">{t("product.specs")}</h2>
          <dl className="mt-3 overflow-hidden rounded-2xl border border-clay-200 bg-white">
            {specs.map((s, i) => (
              <div
                key={i}
                className="flex gap-4 border-b border-clay-100 px-4 py-3 text-[14px] last:border-0"
              >
                <dt className="w-32 shrink-0 text-ink-500">{s.k}</dt>
                <dd className="flex-1">{s.v}</dd>
              </div>
            ))}
            <div className="flex gap-4 border-t border-clay-100 px-4 py-3 text-[14px]">
              <dt className="w-32 shrink-0 text-ink-500">Weight</dt>
              <dd className="flex-1">{(product.weightG / 1000).toFixed(2)} kg</dd>
            </div>
            <div className="flex gap-4 border-t border-clay-100 px-4 py-3 text-[14px]">
              <dt className="w-32 shrink-0 text-ink-500">Package</dt>
              <dd className="flex-1">
                {product.lengthCm} × {product.widthCm} × {product.heightCm} cm
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* --------------------------------------------------------- 评价 */}
      <section className="mt-14">
        <h2 className="font-display text-[22px]">{t("product.reviews")}</h2>
        {product.reviews.length === 0 ? (
          <p className="mt-3 text-[14.5px] text-ink-500">{t("product.noReviews")}</p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {product.reviews.map((r) => (
              <figure key={r.id} className="card p-5">
                <Stars rating={r.rating} />
                {r.title && <p className="mt-2 font-medium">{r.title}</p>}
                <blockquote className="mt-1 text-[14px] leading-relaxed text-ink-700">
                  {r.body}
                </blockquote>
                <figcaption className="mt-3 flex items-center gap-2 text-[12.5px] text-ink-500">
                  <span>{r.authorName}</span>
                  <span>{REGION_META[r.regionCode as keyof typeof REGION_META]?.flag}</span>
                  {r.verified && (
                    <span className="chip bg-moss-100 text-moss-700">{t("product.verified")}</span>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      {/* ------------------------------------------------------ 相关推荐 */}
      {related.items.length > 1 && (
        <section className="mt-14">
          <h2 className="mb-5 font-display text-[22px]">{t("product.related")}</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.items
              .filter((p) => p.id !== product.id)
              .slice(0, 4)
              .map((p) => (
                <ProductCard key={p.id} product={p} fmt={fmt} href={href} t={t} />
              ))}
          </div>
        </section>
      )}

      {/* 汇率提示：非本币结算时给出人民币参考，方便商家对账 */}
      <p className="mt-10 text-[12px] text-ink-500">
        {formatMinor(base.amountMinor, region.money)} ≈ CNY{" "}
        {(base.amountMinor / 10 ** region.decimals / region.fxRate).toFixed(2)}
      </p>
    </div>
  );
}
