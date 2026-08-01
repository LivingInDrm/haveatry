import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listCategories, listProducts, pickTranslation, type SortKey } from "@/lib/catalog";
import { loadStore } from "@/lib/storefront";
import { ProductCard } from "@/components/ProductCard";
import { SortSelect } from "@/components/SortSelect";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 24;

type Props = {
  params: Promise<{ market: string; slug: string }>;
  searchParams: Promise<{ sort?: string; page?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { market: slug, slug: catSlug } = await params;
  const store = await loadStore(slug);
  if (catSlug === "all") return { title: store.t("nav.all") };

  const categories = await listCategories();
  const cat = categories.find((c) => c.slug === catSlug);
  if (!cat) return {};
  const name = pickTranslation(cat.translations, store.market.locale, cat.nameZh).name;
  return {
    title: name,
    alternates: { canonical: `/${store.market.slug}/c/${catSlug}` },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { market: marketSlug, slug } = await params;
  const { sort = "popular", page = "1" } = await searchParams;
  const store = await loadStore(marketSlug);
  const { market, region, t, fmt, href } = store;

  const categories = await listCategories();
  const isAll = slug === "all";
  const category = isAll ? null : categories.find((c) => c.slug === slug);
  if (!isAll && !category) notFound();

  const sortKey = (["popular", "newest", "price_asc", "price_desc"] as const).includes(sort as SortKey)
    ? (sort as SortKey)
    : "popular";
  const pageNum = Math.max(1, Number(page) || 1);

  const { items, total } = await listProducts({
    region,
    locale: market.locale,
    categorySlug: isAll ? undefined : slug,
    sort: sortKey,
    take: PAGE_SIZE,
    skip: (pageNum - 1) * PAGE_SIZE,
  });

  const title = isAll
    ? t("nav.all")
    : pickTranslation(category!.translations, market.locale, category!.nameZh).name;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="container-x py-8 lg:py-12">
      <nav className="mb-4 flex items-center gap-1.5 text-[13px] text-ink-500">
        <Link href={href("")} className="hover:text-ink-900">
          {t("nav.home")}
        </Link>
        <span>/</span>
        <span className="text-ink-900">{title}</span>
      </nav>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] tracking-tight">{title}</h1>
          <p className="mt-1 text-[13.5px] text-ink-500">{t("list.results", { n: total })}</p>
        </div>
        <SortSelect
          label={t("list.sortBy")}
          value={sortKey}
          options={[
            { value: "popular", label: t("list.sort.popular") },
            { value: "newest", label: t("list.sort.newest") },
            { value: "price_asc", label: t("list.sort.priceAsc") },
            { value: "price_desc", label: t("list.sort.priceDesc") },
          ]}
        />
      </div>

      {/* 分类横向导航 */}
      <div className="no-scrollbar -mx-4 mb-8 flex gap-2 overflow-x-auto px-4 pb-1">
        <Link
          href={href("/c/all")}
          className={`chip shrink-0 border px-3.5 py-2 text-[13px] ${
            isAll ? "border-ink-900 bg-ink-900 text-white" : "border-clay-200 bg-white hover:border-ink-900"
          }`}
        >
          {t("nav.all")}
        </Link>
        {categories.map((c) => (
          <Link
            key={c.id}
            href={href(`/c/${c.slug}`)}
            className={`chip shrink-0 border px-3.5 py-2 text-[13px] ${
              c.slug === slug ? "border-ink-900 bg-ink-900 text-white" : "border-clay-200 bg-white hover:border-ink-900"
            }`}
          >
            <span aria-hidden>{c.icon}</span>
            {pickTranslation(c.translations, market.locale, c.nameZh).name}
          </Link>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="py-20 text-center text-ink-500">{t("list.empty")}</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((p, i) => (
            <ProductCard key={p.id} product={p} fmt={fmt} href={href} t={t} priority={i < 4} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="mt-10 flex justify-center gap-1.5">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={`${href(`/c/${slug}`)}?sort=${sortKey}&page=${n}`}
              className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-[14px] ${
                n === pageNum ? "bg-ink-900 text-white" : "bg-white text-ink-700 hover:bg-clay-100"
              }`}
            >
              {n}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
