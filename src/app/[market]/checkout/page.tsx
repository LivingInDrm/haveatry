import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { getCart } from "@/lib/cart";
import { loadStore } from "@/lib/storefront";
import { imageUrl } from "@/lib/image";
import { computeTotals } from "@/lib/totals";
import { ADDRESS_SCHEMAS } from "@/lib/address";
import { CheckoutForm, type PaymentOption, type ShippingOption } from "@/components/CheckoutForm";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ market: string }>;
}): Promise<Metadata> {
  const { market } = await params;
  const store = await loadStore(market);
  return { title: store.t("checkout.title"), robots: { index: false } };
}

export default async function CheckoutPage({ params }: { params: Promise<{ market: string }> }) {
  const { market: marketSlug } = await params;
  const store = await loadStore(marketSlug);
  const { market, region, t, fmt, href } = store;

  const cart = await getCart(market.region, market.locale);
  if (cart.lines.length === 0) redirect(href("/cart"));

  const [shippingMethods, paymentMethods, coupon] = await Promise.all([
    prisma.shippingMethod.findMany({
      where: { regionId: region.id, active: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.paymentMethod.findMany({
      where: { regionId: region.id, active: true },
      orderBy: { sortOrder: "asc" },
    }),
    cart.couponCode ? prisma.coupon.findUnique({ where: { code: cart.couponCode } }) : null,
  ]);

  const schema = ADDRESS_SCHEMAS[market.region];
  const firstShipping = shippingMethods[0];

  const initialTotals = computeTotals({
    region,
    items: cart.lines,
    shipping: firstShipping,
    coupon,
    cod: paymentMethods[0]?.code === "cod",
  });

  const shippingOptions: ShippingOption[] = shippingMethods.map((s) => {
    const totals = computeTotals({ region, items: cart.lines, shipping: s, coupon });
    return {
      code: s.code,
      name: market.locale === "zh" ? s.nameZh : s.nameEn,
      priceLabel: totals.shippingMinor === 0 ? t("checkout.free") : fmt(totals.shippingMinor),
      days: t("checkout.days", { min: s.minDays, max: s.maxDays }),
      codSupported: s.codSupported && region.codEnabled,
    };
  });

  const paymentOptions: PaymentOption[] = paymentMethods.map((p) => ({
    code: p.code,
    name: market.locale === "zh" ? p.nameZh : p.nameEn,
    icon: p.icon,
    hint: p.hintEn,
    isCod: p.code === "cod",
  }));

  return (
    <div className="container-x py-8 lg:py-12">
      <h1 className="mb-8 font-display text-[32px] tracking-tight">{t("checkout.title")}</h1>

      {/* 商品清单（移动端折叠在摘要之上，桌面端在左栏顶部） */}
      <ul className="mb-8 flex gap-3 overflow-x-auto pb-2">
        {cart.lines.map((l) => (
          <li key={l.id} className="relative shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl({ kind: l.categorySlug, seed: l.imageSeed, color: l.colorHex, size: 160 })}
              alt={l.name}
              width={64}
              height={64}
              className="h-16 w-16 rounded-xl bg-clay-100 object-cover"
            />
            <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-ink-900 px-1 text-[11px] font-medium text-white">
              {l.quantity}
            </span>
          </li>
        ))}
      </ul>

      <CheckoutForm
        marketSlug={market.slug}
        states={schema.states}
        postalPattern={schema.postalPattern}
        postalPlaceholder={schema.postalPlaceholder}
        phonePrefix={schema.phonePrefix}
        phonePlaceholder={schema.phonePlaceholder}
        requiresTaxId={schema.requiresTaxId}
        shippingOptions={shippingOptions}
        paymentOptions={paymentOptions}
        taxName={region.taxName}
        taxInclusive={region.taxInclusive}
        initialQuote={{
          totals: {
            discountMinor: initialTotals.discountMinor,
            codFeeMinor: initialTotals.codFeeMinor,
            taxMinor: initialTotals.taxMinor,
          },
          codBlocked: false,
          codMaxLabel: region.codMaxMinor > 0 ? fmt(region.codMaxMinor) : null,
          labels: {
            subtotal: fmt(initialTotals.subtotalMinor),
            discount: fmt(initialTotals.discountMinor),
            shipping: initialTotals.shippingMinor === 0 ? null : fmt(initialTotals.shippingMinor),
            tax: fmt(initialTotals.taxMinor),
            codFee: fmt(initialTotals.codFeeMinor),
            total: fmt(initialTotals.totalMinor),
          },
        }}
        labels={{
          contact: t("checkout.contact"),
          shippingAddress: t("checkout.shippingAddress"),
          shippingMethod: t("checkout.shippingMethod"),
          paymentMethod: t("checkout.paymentMethod"),
          summary: t("checkout.summary"),
          placeOrder: t("checkout.placeOrder"),
          placing: t("checkout.placing"),
          name: t("checkout.name"),
          email: t("checkout.email"),
          phone: t("checkout.phone"),
          taxId: t("checkout.taxId"),
          line1: t("checkout.line1"),
          line2: t("checkout.line2"),
          city: t("checkout.city"),
          state: t("checkout.state"),
          postal: t("checkout.postal"),
          note: t("checkout.note"),
          subtotal: t("cart.subtotal"),
          discount: t("checkout.discount"),
          shipping: t("checkout.shipping"),
          tax: region.taxName,
          codFee: t("checkout.codFee"),
          total: t("checkout.total"),
          free: t("checkout.free"),
          required: t("checkout.required"),
          invalidEmail: t("checkout.invalidEmail"),
          invalidPhone: t("checkout.invalidPhone"),
          secure: t("checkout.secure"),
          error: t("common.error"),
        }}
      />
    </div>
  );
}
