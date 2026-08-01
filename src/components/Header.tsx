import { HeaderClient, type MarketOption, type NavCategory } from "@/components/HeaderClient";
import { listCategories } from "@/lib/catalog";
import { pickTranslation } from "@/lib/catalog";
import { getCart } from "@/lib/cart";
import { MARKETS, REGION_META } from "@/lib/markets";
import type { StoreContext } from "@/lib/storefront";

export async function Header({ store }: { store: StoreContext }) {
  const { market, region, t, fmt } = store;
  const [categories, cart] = await Promise.all([
    listCategories(),
    getCart(market.region, market.locale),
  ]);

  const navCategories: NavCategory[] = categories.map((c) => ({
    slug: c.slug,
    icon: c.icon,
    name: pickTranslation(c.translations, market.locale, c.nameZh).name,
  }));

  const markets: MarketOption[] = MARKETS.map((m) => ({
    slug: m.slug,
    label: m.label,
    flag: REGION_META[m.region].flag,
    country: market.locale === "zh" ? REGION_META[m.region].zh : REGION_META[m.region].en,
    current: m.slug === market.slug,
  }));

  const announcement =
    region.freeShippingMinor > 0
      ? t("product.freeShippingOver", { amount: fmt(region.freeShippingMinor) })
      : t("brand.tagline");

  return (
    <HeaderClient
      marketSlug={market.slug}
      brand={process.env.NEXT_PUBLIC_SITE_NAME || "Nestora"}
      categories={navCategories}
      markets={markets}
      cartCount={cart.count}
      announcement={announcement}
      labels={{
        shop: t("nav.shop"),
        all: t("nav.all"),
        bestsellers: t("nav.bestsellers"),
        track: t("nav.track"),
        help: t("nav.help"),
        account: t("nav.account"),
        cart: t("nav.cart"),
        search: t("nav.search"),
        searchPlaceholder: t("nav.searchPlaceholder"),
        shipTo: t("footer.shipTo"),
        menu: t("nav.menu"),
        close: t("common.close"),
      }}
    />
  );
}
