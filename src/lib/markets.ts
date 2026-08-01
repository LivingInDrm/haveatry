/**
 * 市场 = 国家/地区 × 语言。URL 第一段就是市场 slug，例如 /th-th、/sg-zh。
 * 这样每种语言都有独立 URL，利于 SEO 与 hreflang。
 */

export const REGION_CODES = ["SG", "MY", "TH", "ID"] as const;
export type RegionCode = (typeof REGION_CODES)[number];

export const LOCALES = ["en", "zh", "ms", "th", "id"] as const;
export type Locale = (typeof LOCALES)[number];

export type Market = {
  slug: string;
  region: RegionCode;
  locale: Locale;
  /** 语言在切换器里的自称 */
  label: string;
  /** hreflang 值 */
  hreflang: string;
  /** 是否为该区域的默认语言 */
  primary: boolean;
};

export const MARKETS: Market[] = [
  { slug: "sg-en", region: "SG", locale: "en", label: "English", hreflang: "en-SG", primary: true },
  { slug: "sg-zh", region: "SG", locale: "zh", label: "中文", hreflang: "zh-SG", primary: false },

  { slug: "my-en", region: "MY", locale: "en", label: "English", hreflang: "en-MY", primary: true },
  { slug: "my-ms", region: "MY", locale: "ms", label: "Bahasa Melayu", hreflang: "ms-MY", primary: false },
  { slug: "my-zh", region: "MY", locale: "zh", label: "中文", hreflang: "zh-MY", primary: false },

  { slug: "th-th", region: "TH", locale: "th", label: "ไทย", hreflang: "th-TH", primary: true },
  { slug: "th-en", region: "TH", locale: "en", label: "English", hreflang: "en-TH", primary: false },

  { slug: "id-id", region: "ID", locale: "id", label: "Bahasa Indonesia", hreflang: "id-ID", primary: true },
  { slug: "id-en", region: "ID", locale: "en", label: "English", hreflang: "en-ID", primary: false },
];

export const DEFAULT_MARKET = "sg-en";

const BY_SLUG = new Map(MARKETS.map((m) => [m.slug, m]));

export function getMarket(slug: string | undefined): Market | null {
  if (!slug) return null;
  return BY_SLUG.get(slug.toLowerCase()) ?? null;
}

export function isMarketSlug(slug: string | undefined): boolean {
  return !!slug && BY_SLUG.has(slug.toLowerCase());
}

export function marketsForRegion(region: RegionCode): Market[] {
  return MARKETS.filter((m) => m.region === region);
}

export function primaryMarket(region: RegionCode): Market {
  return MARKETS.find((m) => m.region === region && m.primary)!;
}

/** 国家展示信息（中文名 / 英文名 / 旗帜） */
export const REGION_META: Record<RegionCode, { zh: string; en: string; flag: string }> = {
  SG: { zh: "新加坡", en: "Singapore", flag: "🇸🇬" },
  MY: { zh: "马来西亚", en: "Malaysia", flag: "🇲🇾" },
  TH: { zh: "泰国", en: "Thailand", flag: "🇹🇭" },
  ID: { zh: "印度尼西亚", en: "Indonesia", flag: "🇮🇩" },
};

/**
 * 根据 CDN 提供的国家码 + Accept-Language 猜测市场。
 * 顺序：命中国家 → 该国语言偏好；否则回落到默认市场。
 */
export function detectMarket(countryHeader?: string | null, acceptLanguage?: string | null): string {
  const country = (countryHeader ?? "").toUpperCase();
  const langs = (acceptLanguage ?? "")
    .split(",")
    .map((p) => p.split(";")[0].trim().toLowerCase())
    .filter(Boolean);

  const region = (REGION_CODES as readonly string[]).includes(country)
    ? (country as RegionCode)
    : null;

  const candidates = region ? marketsForRegion(region) : MARKETS;

  for (const lang of langs) {
    const base = lang.split("-")[0];
    const hit = candidates.find((m) => m.locale === base);
    if (hit) return hit.slug;
  }

  if (region) return primaryMarket(region).slug;

  // 没有国家信息时，用语言粗略映射到最可能的市场
  for (const lang of langs) {
    const base = lang.split("-")[0];
    if (base === "th") return "th-th";
    if (base === "id") return "id-id";
    if (base === "ms") return "my-ms";
    if (base === "zh") return "sg-zh";
  }
  return DEFAULT_MARKET;
}
