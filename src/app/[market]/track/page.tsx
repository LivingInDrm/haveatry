import Link from "next/link";
import type { Metadata } from "next";
import { Package, Search } from "lucide-react";
import { prisma } from "@/lib/db";
import { loadStore } from "@/lib/storefront";
import { getCarrier, trackingUrl } from "@/lib/shipping";
import { formatMinor } from "@/lib/money";
import type { DictKey } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ market: string }>;
  searchParams: Promise<{ number?: string; contact?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { market } = await params;
  const store = await loadStore(market);
  return { title: store.t("track.title") };
}

export default async function TrackPage({ params, searchParams }: Props) {
  const [{ market: marketSlug }, query] = await Promise.all([params, searchParams]);
  const store = await loadStore(marketSlug);
  const { t, region, href } = store;

  const number = (query.number ?? "").trim();
  const contact = (query.contact ?? "").trim().toLowerCase();

  const order = number
    ? await prisma.order.findUnique({
        where: { number },
        include: {
          items: true,
          shipments: { include: { events: { orderBy: { occurredAt: "desc" } } } },
        },
      })
    : null;

  // 只有订单号 + 邮箱/手机号都对得上才展示，避免订单号被枚举。
  // 注意：手机号比对必须先确认输入里确实有足够位数的数字，
  // 否则 endsWith("") 对任何号码都为真，等于没有校验。
  const contactDigits = contact.replace(/\D/g, "");
  const emailMatched = contact.includes("@") && order?.email.toLowerCase() === contact;
  const phoneMatched =
    contactDigits.length >= 6 &&
    (order?.phone.replace(/\D/g, "") ?? "").endsWith(contactDigits.slice(-8));
  const matched = !!order && (emailMatched || phoneMatched);

  const notFound = !!number && !matched;
  const shipment = matched ? order!.shipments[0] : null;

  const fmt = (n: number) =>
    formatMinor(n, {
      currency: order?.currency ?? region.currency,
      symbol: region.symbol,
      decimals: order?.decimals ?? region.decimals,
      symbolPrefix: region.symbolPrefix,
      thousandSep: region.thousandSep,
      decimalSep: region.decimalSep,
    });

  const statusKey = `status.${order?.status ?? "pending"}` as DictKey;

  return (
    <div className="container-x max-w-2xl py-10 lg:py-16">
      <h1 className="font-display text-[30px] tracking-tight">{t("track.title")}</h1>
      <p className="mt-2 text-[15px] text-ink-500">{t("track.body")}</p>

      <form method="get" className="mt-6 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <div>
          <label className="label" htmlFor="number">{t("track.number")}</label>
          <input id="number" name="number" defaultValue={number} placeholder="HT-SG-250801-0001" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="contact">{t("track.contact")}</label>
          <input id="contact" name="contact" defaultValue={query.contact ?? ""} className="input" />
        </div>
        <button type="submit" className="btn-primary self-end">
          <Search size={16} />
          {t("track.submit")}
        </button>
      </form>

      {notFound && (
        <p className="mt-6 rounded-xl bg-[#fdeceb] px-4 py-3 text-[14px] text-[#b5442f]">
          {t("track.notFound")}
        </p>
      )}

      {matched && order && (
        <section className="mt-8 rounded-2xl border border-clay-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[13px] text-ink-500">{order.number}</p>
              <p className="font-display text-[22px]">{t(statusKey)}</p>
            </div>
            <p className="text-[19px] font-semibold">{fmt(order.totalMinor)}</p>
          </div>

          {shipment ? (
            <>
              <p className="mt-4 text-[14px] text-ink-500">
                {t("track.carrier")}: {getCarrier(shipment.carrierCode)?.nameEn ?? shipment.carrierCode}
                {" · "}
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
              <ol className="mt-5 space-y-3.5 border-l border-clay-200 pl-4">
                {shipment.events.map((e, i) => (
                  <li key={e.id} className="relative text-[13.5px]">
                    <span
                      className={`absolute -left-[21px] top-1.5 h-2 w-2 rounded-full ${
                        i === 0 ? "bg-moss-600 ring-4 ring-moss-100" : "bg-clay-300"
                      }`}
                    />
                    <p className={i === 0 ? "font-medium text-ink-900" : "text-ink-700"}>{e.message}</p>
                    <p className="text-ink-500">
                      {e.location} · {e.occurredAt.toISOString().slice(0, 16).replace("T", " ")}
                    </p>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <p className="mt-4 flex items-center gap-2 text-[14px] text-ink-500">
              <Package size={16} /> {t("track.noShipment")}
            </p>
          )}

          <Link
            href={href(`/order/${order.number}`)}
            className="mt-6 inline-block text-[14px] underline underline-offset-4"
          >
            {t("success.orderNumber")} →
          </Link>
        </section>
      )}
    </div>
  );
}
