import { computeTax } from "@/lib/money";
import type { RegionView } from "@/lib/catalog";
import type { Coupon, ShippingMethod } from "@prisma/client";

export type TotalsInput = {
  region: RegionView;
  items: { unitPriceMinor: number; quantity: number; weightG: number }[];
  shipping?: Pick<
    ShippingMethod,
    "baseMinor" | "perHalfKgMinor" | "freeOverMinor" | "codSupported"
  > | null;
  coupon?: Coupon | null;
  /** 是否为货到付款 */
  cod?: boolean;
};

export type Totals = {
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  taxMinor: number;
  codFeeMinor: number;
  totalMinor: number;
  totalWeightG: number;
  /** 距离免邮还差多少；0 表示已免邮或未设免邮 */
  freeShippingGapMinor: number;
  freeShippingThresholdMinor: number;
};

/** 体积重（克）：长×宽×高(cm) / 5000 × 1000，跨境常用 5000 除数 */
export function volumetricWeightG(l: number, w: number, h: number): number {
  return Math.round(((l * w * h) / 5000) * 1000);
}

export function computeShipping(
  method: TotalsInput["shipping"],
  subtotalMinor: number,
  totalWeightG: number,
  region: RegionView,
): { shippingMinor: number; thresholdMinor: number } {
  if (!method) return { shippingMinor: 0, thresholdMinor: 0 };

  const threshold = method.freeOverMinor > 0 ? method.freeOverMinor : region.freeShippingMinor;
  if (threshold > 0 && subtotalMinor >= threshold) {
    return { shippingMinor: 0, thresholdMinor: threshold };
  }

  // 首 500g 计基础运费，之后每满 500g 递增
  const extraHalfKg = Math.max(0, Math.ceil(totalWeightG / 500) - 1);
  const shippingMinor = method.baseMinor + extraHalfKg * method.perHalfKgMinor;
  return { shippingMinor, thresholdMinor: threshold };
}

export function computeDiscount(
  coupon: Coupon | null | undefined,
  subtotalMinor: number,
  shippingMinor: number,
  region: RegionView,
): { discountMinor: number; shippingOverrideMinor: number | null } {
  if (!coupon || !coupon.active) return { discountMinor: 0, shippingOverrideMinor: null };

  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) return { discountMinor: 0, shippingOverrideMinor: null };
  if (coupon.endsAt && coupon.endsAt < now) return { discountMinor: 0, shippingOverrideMinor: null };
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    return { discountMinor: 0, shippingOverrideMinor: null };
  }

  const minMinor = cnyToRegionMinor(coupon.minSubtotalCny, region);
  if (subtotalMinor < minMinor) return { discountMinor: 0, shippingOverrideMinor: null };

  if (coupon.type === "free_shipping") {
    return { discountMinor: 0, shippingOverrideMinor: 0 };
  }

  let discount =
    coupon.type === "percent"
      ? Math.round((subtotalMinor * coupon.value) / 100)
      : cnyToRegionMinor(coupon.value, region);

  if (coupon.maxDiscountCny > 0) {
    discount = Math.min(discount, cnyToRegionMinor(coupon.maxDiscountCny, region));
  }
  discount = Math.min(discount, subtotalMinor);
  void shippingMinor;
  return { discountMinor: discount, shippingOverrideMinor: null };
}

function cnyToRegionMinor(cnyCents: number, region: RegionView): number {
  return Math.round((cnyCents / 100) * region.fxRate * 10 ** region.decimals);
}

export function computeTotals(input: TotalsInput): Totals {
  const { region, items, shipping, coupon, cod } = input;

  const subtotalMinor = items.reduce((s, i) => s + i.unitPriceMinor * i.quantity, 0);
  const totalWeightG = items.reduce((s, i) => s + i.weightG * i.quantity, 0);

  const { shippingMinor: rawShipping, thresholdMinor } = computeShipping(
    shipping,
    subtotalMinor,
    totalWeightG,
    region,
  );

  const { discountMinor, shippingOverrideMinor } = computeDiscount(
    coupon,
    subtotalMinor,
    rawShipping,
    region,
  );
  const shippingMinor = shippingOverrideMinor ?? rawShipping;

  const codFeeMinor = cod && region.codEnabled ? region.codFeeMinor : 0;

  // 计税基数：商品净额 + 运费（东南亚多数市场运费同样计税）
  const taxable = Math.max(0, subtotalMinor - discountMinor) + shippingMinor;
  const belowDeMinimis = region.deMinimisMinor > 0 && subtotalMinor < region.deMinimisMinor;
  const taxMinor = belowDeMinimis ? 0 : computeTax(taxable, region.taxRate, region.taxInclusive);

  // 含税展示时税额已包含在商品价里，不再累加
  const totalMinor =
    Math.max(0, subtotalMinor - discountMinor) +
    shippingMinor +
    codFeeMinor +
    (region.taxInclusive ? 0 : taxMinor);

  const freeShippingGapMinor =
    thresholdMinor > 0 && subtotalMinor < thresholdMinor ? thresholdMinor - subtotalMinor : 0;

  return {
    subtotalMinor,
    discountMinor,
    shippingMinor,
    taxMinor,
    codFeeMinor,
    totalMinor,
    totalWeightG,
    freeShippingGapMinor,
    freeShippingThresholdMinor: thresholdMinor,
  };
}
