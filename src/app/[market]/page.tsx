import Link from "next/link";
import { Truck, Wallet, RotateCcw, MessageCircle, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/db";
import { listCategories, listProducts, pickTranslation } from "@/lib/catalog";
import { loadStore, imageUrl } from "@/lib/storefront";
import { ProductCard } from "@/components/ProductCard";
import { Stars } from "@/components/Stars";
import { REGION_META } from "@/lib/markets";

export const dynamic = "force-dynamic";

export default async function HomePage({ params }: { params: Promise<{ market: string }> }) {
  const { market: slug } = await params;
  const store = await loadStore(slug);
  const { market, region, t, fmt, href } = store;

  const [categories, featured, newest, methods, reviews] = await Promise.all([
    listCategories(),
    listProducts({ region, locale: market.locale, featured: true, take: 8 }),
    listProducts({ region, locale: market.locale, sort: "newest", take: 4 }),
    prisma.paymentMethod.findMany({
      where: { regionId: region.id, active: true },
      orderBy: { sortOrder: "asc" },
      take: 3,
    }),
    prisma.review.findMany({
      where: { approved: true, regionCode: market.region },
      orderBy: { createdAt: "desc" },
      take: 3,
      include: { product: { include: { translations: true, category: true } } },
    }),
  ]);

  const shipping = await prisma.shippingMethod.findFirst({
    where: { regionId: region.id, active: true },
    orderBy: { sortOrder: "asc" },
  });

  const heroProducts = featured.items.slice(0, 3);
  const countryName = market.locale === "zh" ? REGION_META[market.region].zh : REGION_META[market.region].en;

  const usps = [
    {
      icon: Truck,
      title: t("usp.delivery"),
      body: t("usp.deliveryBody", { days: `${shipping?.minDays ?? 3}–${shipping?.maxDays ?? 7}` }),
    },
    {
      icon: Wallet,
      title: t("usp.payment"),
      body: t("usp.paymentBody", { methods: methods.map((m) => m.nameEn).slice(0, 2).join(", ") }),
    },
    { icon: RotateCcw, title: t("usp.returns"), body: t("usp.returnsBody") },
    { icon: MessageCircle, title: t("usp.support"), body: t("usp.supportBody") },
  ];

  return (
    <>
      {/* ---------------------------------------------------------- Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-clay-100 via-clay-50 to-moss-50">
        <div className="container-x grid items-center gap-10 py-14 lg:grid-cols-[1.05fr_1fr] lg:py-20">
          <div className="animate-fade-up">
            <span className="chip bg-moss-100 text-moss-700">{t("home.heroEyebrow")}</span>
            <h1 className="mt-4 font-display text-[38px] leading-[1.08] tracking-tight text-ink-900 sm:text-[52px]">
              {t("home.heroTitle")}
            </h1>
            <p className="mt-4 max-w-lg text-[15.5px] leading-relaxed text-ink-500">
              {t("home.heroBody")}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={href("/c/all")} className="btn-primary">
                {t("home.heroCta")}
                <ArrowRight size={16} />
              </Link>
              <Link href={href("/c/storage")} className="btn-secondary">
                {t("home.heroCta2")}
              </Link>
            </div>
            <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-ink-500">
              <span className="inline-flex items-center gap-1.5">
                {REGION_META[market.region].flag} {countryName}
              </span>
              {region.freeShippingMinor > 0 && (
                <span>{t("product.freeShippingOver", { amount: fmt(region.freeShippingMinor) })}</span>
              )}
              {region.codEnabled && <span>{t("product.codAvailable")}</span>}
            </p>
          </div>

          <div className="relative grid grid-cols-2 gap-3 sm:gap-4">
            {heroProducts[0] && (
              <Link
                href={href(`/p/${heroProducts[0].slug}`)}
                className="col-span-2 overflow-hidden rounded-3xl shadow-lift transition hover:-translate-y-0.5"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl({
                    url: heroProducts[0].imageUrl,
                    kind: heroProducts[0].categorySlug,
                    seed: heroProducts[0].imageSeed,
                    color: heroProducts[0].colorHex,
                    size: 900,
                  })}
                  alt={heroProducts[0].name}
                  width={900}
                  height={520}
                  className="h-52 w-full object-cover sm:h-64"
                  fetchPriority="high"
                />
              </Link>
            )}
            {heroProducts.slice(1, 3).map((p) => (
              <Link
                key={p.id}
                href={href(`/p/${p.slug}`)}
                className="overflow-hidden rounded-3xl shadow-card transition hover:-translate-y-0.5"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl({ url: p.imageUrl, kind: p.categorySlug, seed: p.imageSeed, color: p.colorHex, size: 500 })}
                  alt={p.name}
                  width={500}
                  height={500}
                  className="h-36 w-full object-cover sm:h-44"
                />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------- USP */}
      <section className="border-y border-clay-200 bg-white">
        <div className="container-x grid grid-cols-2 gap-x-6 gap-y-5 py-7 lg:grid-cols-4">
          {usps.map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex items-start gap-3">
              <Icon size={20} className="mt-0.5 shrink-0 text-moss-600" strokeWidth={1.75} />
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-ink-900">{title}</p>
                <p className="truncate text-[12.5px] text-ink-500">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------ 分类导航 */}
      <section className="container-x py-14">
        <h2 className="font-display text-[28px] tracking-tight">{t("home.categories")}</h2>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {categories.map((c) => (
            <Link
              key={c.id}
              href={href(`/c/${c.slug}`)}
              className="group flex flex-col items-center gap-2 rounded-2xl border border-clay-200 bg-white px-3 py-5 text-center transition hover:border-ink-900 hover:shadow-card"
            >
              <span className="text-[26px] transition-transform group-hover:scale-110">{c.icon}</span>
              <span className="text-[13.5px] font-medium leading-tight">
                {pickTranslation(c.translations, market.locale, c.nameZh).name}
              </span>
              <span className="text-[11.5px] text-ink-500">{c._count.products}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------ 精选商品 */}
      <section className="container-x pb-14">
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 className="font-display text-[28px] tracking-tight">{t("home.featured")}</h2>
          <Link href={href("/c/all")} className="shrink-0 text-[14px] font-medium underline-offset-4 hover:underline">
            {t("home.viewAll")} →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {featured.items.map((p, i) => (
            <ProductCard
              key={p.id}
              product={p}
              fmt={fmt}
              href={href}
              t={t}
              priority={i < 4}
            />
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ 本地支付/配送 */}
      <section className="bg-ink-900 text-clay-100">
        <div className="container-x grid gap-8 py-14 md:grid-cols-2 md:items-center">
          <div>
            <h2 className="font-display text-[30px] leading-tight text-white">
              {t("usp.payment")} · {countryName}
            </h2>
            <p className="mt-3 max-w-md text-[14.5px] text-clay-200/80">
              {t("usp.paymentBody", { methods: methods.map((m) => m.nameEn).join(", ") })}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {methods.map((m) => (
                <span key={m.id} className="chip border border-white/15 bg-white/5 px-3 py-1.5 text-[12.5px]">
                  <span aria-hidden>{m.icon}</span> {m.nameEn}
                </span>
              ))}
              {region.codEnabled && (
                <span className="chip border border-white/15 bg-white/5 px-3 py-1.5 text-[12.5px]">
                  💵 {t("product.codAvailable")}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {newest.items.slice(0, 4).map((p) => (
              <Link
                key={p.id}
                href={href(`/p/${p.slug}`)}
                className="overflow-hidden rounded-2xl bg-white/5 transition hover:bg-white/10"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl({ url: p.imageUrl, kind: p.categorySlug, seed: p.imageSeed, color: p.colorHex, size: 400 })}
                  alt={p.name}
                  width={400}
                  height={300}
                  loading="lazy"
                  className="h-28 w-full object-cover"
                />
                <div className="px-3 py-2.5">
                  <p className="truncate text-[13px] text-white">{p.name}</p>
                  <p className="text-[13px] font-medium text-clay-200">{fmt(p.amountMinor)}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- 评价 */}
      {reviews.length > 0 && (
        <section className="container-x py-14">
          <h2 className="font-display text-[28px] tracking-tight">{t("home.reviewsTitle")}</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {reviews.map((r) => (
              <figure key={r.id} className="card flex flex-col gap-3 p-5">
                <Stars rating={r.rating} />
                <blockquote className="flex-1 text-[14.5px] leading-relaxed text-ink-700">
                  {r.title && <span className="block font-medium text-ink-900">{r.title}</span>}
                  {r.body}
                </blockquote>
                <figcaption className="flex items-center justify-between text-[12.5px] text-ink-500">
                  <span>
                    {r.authorName} · {REGION_META[r.regionCode as keyof typeof REGION_META]?.flag}
                  </span>
                  <Link href={href(`/p/${r.product.slug}`)} className="underline-offset-2 hover:underline">
                    {pickTranslation(r.product.translations, market.locale, r.product.nameZh).name}
                  </Link>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
