import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { loadStore } from "@/lib/storefront";
import { MARKETS, getMarket } from "@/lib/markets";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ market: string }>;
}): Promise<Metadata> {
  const { market: slug } = await params;
  const market = getMarket(slug);
  if (!market) return {};

  const languages: Record<string, string> = {};
  for (const m of MARKETS) languages[m.hreflang] = `/${m.slug}`;
  languages["x-default"] = "/sg-en";

  return {
    alternates: { canonical: `/${market.slug}`, languages },
  };
}

export default async function MarketLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ market: string }>;
}) {
  const { market } = await params;
  const store = await loadStore(market);

  return (
    <div className="flex min-h-screen flex-col">
      <Header store={store} />
      <main className="flex-1">{children}</main>
      <Footer store={store} />
    </div>
  );
}
