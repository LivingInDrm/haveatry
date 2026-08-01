import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { CheckCircle2, Clock, Copy, Package } from "lucide-react";
import { prisma } from "@/lib/db";
import { loadStore } from "@/lib/storefront";
import { imageUrl } from "@/lib/image";
import { isDemoPayments } from "@/lib/payments";
import { SimulatePayButton } from "@/components/SimulatePayButton";
import { formatMinor } from "@/lib/money";
import { trackingUrl, getCarrier } from "@/lib/shipping";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false } };

export default async function OrderPage({
  params,
}: {
  params: Promise<{ market: string; number: string }>;
}) {
  const { market: marketSlug, number } = await params;
  const store = await loadStore(marketSlug);
  const { market, region, t, href } = store;

  const order = await prisma.order.findUnique({
    where: { number: decodeURIComponent(number) },
    include: {
      items: { include: { product: { include: { category: true } } } },
      payments: { orderBy: { createdAt: "desc" } },
      shipments: { include: { events: { orderBy: { occurredAt: "desc" } } } },
      shippingAddress: true,
      region: true,
    },
  });
  if (!order) notFound();

  const money = {
    currency: order.currency,
    symbol: region.symbol,
    decimals: order.decimals,
    symbolPrefix: region.symbolPrefix,
    thousandSep: region.thousandSep,
    decimalSep: region.decimalSep,
  };
  const fmt = (n: number) => formatMinor(n, money);

  const payment = order.payments[0];
  const paid = order.paymentStatus === "paid";
  const isCod = order.paymentMethodCode === "cod";
  const shipment = order.shipments[0];

  let qrSvg: string | null = null;
  if (!paid && payment?.qrPayload) {
    qrSvg = await QRCode.toString(payment.qrPayload, {
      type: "svg",
      margin: 1,
      width: 220,
      color: { dark: "#221f1d", light: "#ffffff" },
    });
  }

  const minutesLeft = payment?.expiresAt
    ? Math.max(0, Math.round((payment.expiresAt.getTime() - Date.now()) / 60000))
    : null;

  return (
    <div className="container-x max-w-3xl py-10 lg:py-14">
      <div className="text-center">
        <CheckCircle2 size={44} className="mx-auto text-moss-600" strokeWidth={1.5} />
        <h1 className="mt-4 font-display text-[30px] leading-tight tracking-tight">
          {t("success.title")}
        </h1>
        <p className="mt-2 text-[15px] text-ink-500">{t("success.subtitle", { email: order.email })}</p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[14px] shadow-card">
          <span className="text-ink-500">{t("success.orderNumber")}</span>
          <span className="font-semibold tracking-wide">{order.number}</span>
          <Copy size={13} className="text-clay-400" />
        </p>
      </div>

      {/* ------------------------------------------------------- 支付区 */}
      {!paid && (
        <section className="mt-8 rounded-2xl border border-clay-200 bg-white p-6">
          {isCod ? (
            <div className="text-center">
              <h2 className="font-display text-[20px]">{t("success.codTitle")}</h2>
              <p className="mt-2 text-[14.5px] text-ink-500">
                {t("success.codBody", { amount: fmt(order.totalMinor) })}
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 text-center">
              <h2 className="font-display text-[20px]">{t("success.payTitle")}</h2>
              {qrSvg ? (
                <>
                  <div
                    className="rounded-2xl border border-clay-200 p-3"
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                  <p className="text-[14px] text-ink-500">{t("success.payQr")}</p>
                  {minutesLeft !== null && (
                    <p className="flex items-center gap-1.5 text-[13px] text-ink-500">
                      <Clock size={13} /> {t("success.payExpires", { mins: minutesLeft })}
                    </p>
                  )}
                </>
              ) : payment?.actionUrl ? (
                <a href={payment.actionUrl} className="btn-primary">
                  {t("success.payTitle")}
                </a>
              ) : null}

              <p className="text-[20px] font-semibold">{fmt(order.totalMinor)}</p>

              {isDemoPayments() && (
                <SimulatePayButton orderNumber={order.number} label={t("success.simulate")} />
              )}
            </div>
          )}
        </section>
      )}

      {paid && (
        <p className="mt-8 flex items-center justify-center gap-2 rounded-2xl bg-moss-50 px-4 py-3 text-[14.5px] text-moss-700">
          <CheckCircle2 size={16} /> {t("success.paid")}
        </p>
      )}

      {/* ------------------------------------------------------- 物流 */}
      {shipment && (
        <section className="mt-6 rounded-2xl border border-clay-200 bg-white p-6">
          <h2 className="flex items-center gap-2 font-display text-[19px]">
            <Package size={18} /> {t("track.status")}
          </h2>
          <p className="mt-2 text-[14px] text-ink-500">
            {t("track.carrier")}: {getCarrier(shipment.carrierCode)?.nameEn ?? shipment.carrierCode} ·{" "}
            {t("track.trackingNo")}:{" "}
            <a
              href={trackingUrl(shipment.carrierCode, shipment.trackingNo)}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-ink-900 underline underline-offset-2"
            >
              {shipment.trackingNo}
            </a>
          </p>
          <ol className="mt-4 space-y-3 border-l border-clay-200 pl-4">
            {shipment.events.map((e) => (
              <li key={e.id} className="relative text-[13.5px]">
                <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-moss-400" />
                <p className="text-ink-900">{e.message}</p>
                <p className="text-ink-500">
                  {e.location} · {e.occurredAt.toISOString().slice(0, 16).replace("T", " ")}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* ------------------------------------------------------- 明细 */}
      <section className="mt-6 rounded-2xl border border-clay-200 bg-white p-6">
        <ul className="divide-y divide-clay-100">
          {order.items.map((i) => (
            <li key={i.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl({
                  kind: i.product.category.slug,
                  seed: i.imageSeed,
                  color: i.colorHex,
                  size: 160,
                })}
                alt={i.nameSnapshot}
                width={56}
                height={56}
                className="h-14 w-14 rounded-lg bg-clay-100 object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px]">{i.nameSnapshot}</p>
                <p className="text-[13px] text-ink-500">
                  {i.variantSnapshot} · ×{i.quantity}
                </p>
              </div>
              <p className="text-[14.5px] font-medium">{fmt(i.totalMinor)}</p>
            </li>
          ))}
        </ul>

        <dl className="mt-4 space-y-1.5 border-t border-clay-200 pt-4 text-[14px]">
          <div className="flex justify-between">
            <dt className="text-ink-500">{t("cart.subtotal")}</dt>
            <dd>{fmt(order.subtotalMinor)}</dd>
          </div>
          {order.discountMinor > 0 && (
            <div className="flex justify-between text-moss-700">
              <dt>{t("checkout.discount")}</dt>
              <dd>−{fmt(order.discountMinor)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-ink-500">{t("checkout.shipping")}</dt>
            <dd>{order.shippingMinor === 0 ? t("checkout.free") : fmt(order.shippingMinor)}</dd>
          </div>
          {order.codFeeMinor > 0 && (
            <div className="flex justify-between">
              <dt className="text-ink-500">{t("checkout.codFee")}</dt>
              <dd>{fmt(order.codFeeMinor)}</dd>
            </div>
          )}
          <div className="flex justify-between border-t border-clay-200 pt-3 text-[17px] font-semibold">
            <dt>{t("checkout.total")}</dt>
            <dd>{fmt(order.totalMinor)}</dd>
          </div>
        </dl>

        {order.shippingAddress && (
          <div className="mt-5 border-t border-clay-200 pt-4 text-[13.5px] text-ink-500">
            <p className="mb-1 font-medium text-ink-900">{t("checkout.shippingAddress")}</p>
            <p>
              {order.shippingAddress.name} · {order.shippingAddress.phone}
            </p>
            <p>
              {order.shippingAddress.line1}
              {order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ""}
            </p>
            <p>
              {order.shippingAddress.city}
              {order.shippingAddress.state ? `, ${order.shippingAddress.state}` : ""}{" "}
              {order.shippingAddress.postal}
            </p>
          </div>
        )}
      </section>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href={href(`/track?number=${order.number}`)} className="btn-secondary">
          {t("success.trackCta")}
        </Link>
        <Link href={href("/c/all")} className="btn-primary">
          {t("success.keepShopping")}
        </Link>
      </div>
    </div>
  );
}
