import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { getCart } from "@/lib/cart";
import { loadStore } from "@/lib/storefront";
import { CartLines, type CartLineView } from "@/components/CartLines";
import { CouponForm } from "@/components/CouponForm";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ market: string }>;
}): Promise<Metadata> {
  const { market } = await params;
  const store = await loadStore(market);
  return { title: store.t("cart.title"), robots: { index: false } };
}

export default async function CartPage({ params }: { params: Promise<{ market: string }> }) {
  const { market: marketSlug } = await params;
  const store = await loadStore(marketSlug);
  const { market, t, fmt, href } = store;

  const cart = await getCart(market.region, market.locale);

  if (cart.lines.length === 0) {
    return (
      <div className="container-x flex flex-col items-center py-24 text-center">
        <ShoppingBag size={40} className="text-clay-300" strokeWidth={1.5} />
        <h1 className="mt-4 font-display text-[26px]">{t("cart.title")}</h1>
        <p className="mt-2 text-ink-500">{t("cart.empty")}</p>
        <Link href={href("/c/all")} className="btn-primary mt-6">
          {t("cart.continue")}
        </Link>
      </div>
    );
  }

  const lines: CartLineView[] = cart.lines.map((l) => ({
    id: l.id,
    slug: l.slug,
    name: l.name,
    variantLabel: l.variantLabel,
    categorySlug: l.categorySlug,
    colorHex: l.colorHex,
    imageSeed: l.imageSeed,
    quantity: l.quantity,
    maxQty: l.maxQty,
    unitPriceLabel: fmt(l.unitPriceMinor),
    lineTotalLabel: fmt(l.lineTotalMinor),
  }));

  const { totals } = cart;

  return (
    <div className="container-x py-8 lg:py-12">
      <h1 className="mb-6 font-display text-[32px] tracking-tight">{t("cart.title")}</h1>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr] lg:gap-10">
        <div>
          {totals.freeShippingThresholdMinor > 0 && (
            <div className="mb-4 rounded-2xl bg-moss-50 px-4 py-3 text-[13.5px] text-moss-700">
              {totals.freeShippingGapMinor > 0
                ? t("cart.freeShippingProgress", { amount: fmt(totals.freeShippingGapMinor) })
                : t("cart.freeShippingHit")}
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-moss-100">
                <div
                  className="h-full rounded-full bg-moss-400 transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      (totals.subtotalMinor / totals.freeShippingThresholdMinor) * 100,
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          <CartLines
            marketSlug={market.slug}
            lines={lines}
            labels={{ remove: t("cart.remove"), qty: t("common.qty"), each: t("common.each") }}
          />

          <Link
            href={href("/c/all")}
            className="mt-4 inline-block text-[14px] text-ink-500 underline-offset-4 hover:text-ink-900 hover:underline"
          >
            ← {t("cart.continue")}
          </Link>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="card space-y-4 p-5">
            <CouponForm
              marketSlug={market.slug}
              applied={cart.couponCode}
              labels={{
                title: t("cart.coupon"),
                apply: t("cart.couponApply"),
                invalid: t("cart.couponInvalid"),
                appliedText: t("cart.couponApplied", { code: "{code}" }),
              }}
            />

            <dl className="space-y-2 border-t border-clay-200 pt-4 text-[14px]">
              <div className="flex justify-between">
                <dt className="text-ink-500">{t("cart.subtotal")}</dt>
                <dd>{fmt(totals.subtotalMinor)}</dd>
              </div>
              {totals.discountMinor > 0 && (
                <div className="flex justify-between text-moss-700">
                  <dt>{t("checkout.discount")}</dt>
                  <dd>−{fmt(totals.discountMinor)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-ink-500">{t("checkout.shipping")}</dt>
                <dd className="text-ink-500">
                  {store.market.locale === "zh" ? "结算时计算" : "Calculated at checkout"}
                </dd>
              </div>
              <div className="flex justify-between border-t border-clay-200 pt-3 text-[17px] font-semibold">
                <dt>{t("checkout.total")}</dt>
                <dd>{fmt(totals.subtotalMinor - totals.discountMinor)}</dd>
              </div>
              {store.region.taxInclusive && (
                <p className="text-[12px] text-ink-500">
                  {t("checkout.tax", { name: store.region.taxName })}
                </p>
              )}
            </dl>

            <Link href={href("/checkout")} className="btn-primary w-full">
              {t("cart.checkout")}
              <ArrowRight size={16} />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
