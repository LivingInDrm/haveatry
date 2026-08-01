import { notFound } from "next/navigation";
import { getMarket, type Market } from "@/lib/markets";
import { getRegion, type RegionView } from "@/lib/catalog";
import { getT, type Translator } from "@/lib/i18n";
import { formatMinor } from "@/lib/money";

export type StoreContext = {
  market: Market;
  region: RegionView;
  t: Translator;
  /** 按当前市场货币格式化金额 */
  fmt: (amountMinor: number) => string;
  /** 生成当前市场下的链接 */
  href: (path: string) => string;
};

/** 每个前台页面的入口：把 market slug 解析成区域 + 词典 + 金额格式化器 */
export async function loadStore(marketSlug: string): Promise<StoreContext> {
  const market = getMarket(marketSlug);
  if (!market) notFound();

  const region = await getRegion(market.region);
  const t = getT(market.locale);

  return {
    market,
    region,
    t,
    fmt: (amountMinor: number) => formatMinor(amountMinor, region.money),
    href: (path: string) => `/${market.slug}${path.startsWith("/") ? path : `/${path}`}`,
  };
}

export { imageUrl } from "@/lib/image";
