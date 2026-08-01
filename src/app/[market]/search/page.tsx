import type { Metadata } from "next";
import { listProducts } from "@/lib/catalog";
import { loadStore } from "@/lib/storefront";
import { ProductCard } from "@/components/ProductCard";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ market: string }>;
  searchParams: Promise<{ q?: string }>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ market }, { q = "" }] = await Promise.all([params, searchParams]);
  const store = await loadStore(market);
  return { title: store.t("search.title", { q }), robots: { index: false } };
}

export default async function SearchPage({ params, searchParams }: Props) {
  const [{ market: marketSlug }, { q = "" }] = await Promise.all([params, searchParams]);
  const store = await loadStore(marketSlug);
  const { market, region, t, fmt, href } = store;

  const { items, total } = q.trim()
    ? await listProducts({ region, locale: market.locale, q, take: 48 })
    : { items: [], total: 0 };

  return (
    <div className="container-x py-8 lg:py-12">
      <h1 className="font-display text-[28px] tracking-tight">{t("search.title", { q })}</h1>
      <p className="mt-1 text-[13.5px] text-ink-500">{t("list.results", { n: total })}</p>

      {items.length === 0 ? (
        <p className="py-20 text-center text-ink-500">{t("search.empty", { q })}</p>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((p, i) => (
            <ProductCard key={p.id} product={p} fmt={fmt} href={href} t={t} priority={i < 4} />
          ))}
        </div>
      )}
    </div>
  );
}
