import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { prisma } from "@/lib/db";
import {
  requireAdminPage, ORDER_STATUS_ZH, PAYMENT_STATUS_ZH, STATUS_TONE,
  formatDateTime, cny, toCnyCents,
} from "@/lib/admin";
import { formatMinor, type MoneyFormat } from "@/lib/money";
import { imageUrl } from "@/lib/image";
import { carriersForRegion, getCarrier, trackingUrl } from "@/lib/shipping";
import { OrderActions } from "@/components/admin/OrderActions";
import { REGION_META, primaryMarket, type RegionCode } from "@/lib/markets";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      region: true,
      shippingAddress: true,
      items: { include: { product: { include: { category: true } } } },
      payments: { orderBy: { createdAt: "desc" } },
      shipments: { include: { events: { orderBy: { occurredAt: "desc" } } } },
      events: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order) notFound();

  const money: MoneyFormat = {
    currency: order.currency,
    symbol: order.region.symbol,
    decimals: order.decimals,
    symbolPrefix: order.region.symbolPrefix,
    thousandSep: order.region.thousandSep,
    decimalSep: order.region.decimalSep,
  };
  const fmt = (n: number) => formatMinor(n, money);

  const costCny = order.items.reduce((s, i) => s + i.costCny * i.quantity, 0);
  const revenueCny = toCnyCents(order.totalMinor, order.region.fxRate, order.decimals);
  const shipment = order.shipments[0];
  const carriers = carriersForRegion(order.region.code as RegionCode).map((c) => ({
    code: c.code,
    name: c.nameZh,
  }));
  const marketSlug = primaryMarket(order.region.code as RegionCode).slug;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/orders" className="btn-ghost -ml-2 text-[13.5px]">
          <ArrowLeft size={15} /> 返回
        </Link>
        <h1 className="font-display text-[24px] tracking-tight">{order.number}</h1>
        <span className={`chip ${STATUS_TONE[order.status] ?? "bg-clay-100"}`}>
          {ORDER_STATUS_ZH[order.status] ?? order.status}
        </span>
        <span className="chip bg-clay-100 text-ink-700">
          {PAYMENT_STATUS_ZH[order.paymentStatus] ?? order.paymentStatus}
        </span>
        {order.riskScore >= 50 && (
          <span className="chip bg-amber-100 text-amber-800">风险评分 {order.riskScore}</span>
        )}
        <Link
          href={`/${marketSlug}/order/${order.number}`}
          target="_blank"
          className="ml-auto btn-ghost text-[13px]"
        >
          客户视图 <ExternalLink size={13} />
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <div className="space-y-4">
          {/* 商品明细 */}
          <section className="card overflow-hidden">
            <h2 className="px-5 pb-2 pt-5 text-[15px] font-medium">商品明细</h2>
            <ul className="divide-y divide-clay-100">
              {order.items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 px-5 py-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageUrl({ kind: i.product.category.slug, seed: i.imageSeed, color: i.colorHex, size: 120 })}
                    alt=""
                    width={44}
                    height={44}
                    className="h-11 w-11 rounded-lg bg-clay-100 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px]">{i.nameSnapshot}</p>
                    <p className="text-[12.5px] text-ink-500">
                      {i.skuSnapshot} · {i.variantSnapshot}
                    </p>
                  </div>
                  <p className="w-14 text-right text-[13.5px] text-ink-500">×{i.quantity}</p>
                  <p className="w-24 text-right text-[14px] tabular-nums">{fmt(i.totalMinor)}</p>
                </li>
              ))}
            </ul>

            <dl className="space-y-1.5 border-t border-clay-200 px-5 py-4 text-[13.5px]">
              <div className="flex justify-between">
                <dt className="text-ink-500">商品小计</dt>
                <dd className="tabular-nums">{fmt(order.subtotalMinor)}</dd>
              </div>
              {order.discountMinor > 0 && (
                <div className="flex justify-between text-moss-700">
                  <dt>优惠 {order.couponCode ? `(${order.couponCode})` : ""}</dt>
                  <dd className="tabular-nums">−{fmt(order.discountMinor)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-ink-500">运费</dt>
                <dd className="tabular-nums">{fmt(order.shippingMinor)}</dd>
              </div>
              {order.codFeeMinor > 0 && (
                <div className="flex justify-between">
                  <dt className="text-ink-500">COD 手续费</dt>
                  <dd className="tabular-nums">{fmt(order.codFeeMinor)}</dd>
                </div>
              )}
              <div className="flex justify-between text-ink-500">
                <dt>含 {order.region.taxName}</dt>
                <dd className="tabular-nums">{fmt(order.taxMinor)}</dd>
              </div>
              {order.refundedMinor > 0 && (
                <div className="flex justify-between text-rose-700">
                  <dt>已退款</dt>
                  <dd className="tabular-nums">−{fmt(order.refundedMinor)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-clay-200 pt-2 text-[16px] font-semibold">
                <dt>订单总额</dt>
                <dd className="tabular-nums">{fmt(order.totalMinor)}</dd>
              </div>
              <div className="flex justify-between pt-1 text-[12.5px] text-ink-500">
                <dt>折合人民币 / 成本 / 毛利</dt>
                <dd className="tabular-nums">
                  {cny(revenueCny)} / {cny(costCny)} /{" "}
                  <span className={revenueCny - costCny > 0 ? "text-moss-700" : "text-[#b5442f]"}>
                    {cny(revenueCny - costCny)}
                  </span>
                </dd>
              </div>
            </dl>
          </section>

          {/* 物流 */}
          {shipment && (
            <section className="card p-5">
              <h2 className="mb-2 text-[15px] font-medium">物流轨迹</h2>
              <p className="text-[13.5px] text-ink-500">
                {getCarrier(shipment.carrierCode)?.nameZh ?? shipment.carrierCode} ·{" "}
                <a
                  href={trackingUrl(shipment.carrierCode, shipment.trackingNo)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-ink-900 underline underline-offset-2"
                >
                  {shipment.trackingNo}
                </a>
              </p>
              <ol className="mt-3 space-y-2.5 border-l border-clay-200 pl-4">
                {shipment.events.map((e) => (
                  <li key={e.id} className="relative text-[13px]">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-moss-400" />
                    <p>{e.message}</p>
                    <p className="text-ink-500">
                      {e.location} · {formatDateTime(e.occurredAt)}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* 操作日志 */}
          <section className="card p-5">
            <h2 className="mb-3 text-[15px] font-medium">订单日志</h2>
            <ol className="space-y-2.5 border-l border-clay-200 pl-4">
              {order.events.map((e) => (
                <li key={e.id} className="relative text-[13px]">
                  <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-clay-300" />
                  <p>{e.message}</p>
                  <p className="text-ink-500">
                    {e.actor} · {formatDateTime(e.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="space-y-4">
          <OrderActions
            orderId={order.id}
            status={order.status}
            paymentStatus={order.paymentStatus}
            carriers={carriers}
            refundableMinor={order.totalMinor - order.refundedMinor}
            currencySymbol={order.region.symbol}
            decimals={order.decimals}
          />

          <section className="card space-y-3 p-5 text-[13.5px]">
            <h2 className="text-[15px] font-medium">客户与收货信息</h2>
            <div>
              <p className="text-ink-500">市场</p>
              <p>
                {REGION_META[order.region.code as keyof typeof REGION_META]?.flag} {order.region.nameZh} ·{" "}
                {order.currency} · 语言 {order.locale}
              </p>
            </div>
            <div>
              <p className="text-ink-500">联系方式</p>
              <p>{order.email}</p>
              <p>{order.phone}</p>
            </div>
            {order.shippingAddress && (
              <div>
                <p className="text-ink-500">收货地址</p>
                <p>{order.shippingAddress.name}</p>
                <p>
                  {order.shippingAddress.line1}
                  {order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ""}
                </p>
                <p>
                  {order.shippingAddress.city}
                  {order.shippingAddress.state ? `, ${order.shippingAddress.state}` : ""}{" "}
                  {order.shippingAddress.postal} {order.shippingAddress.country}
                </p>
                {order.shippingAddress.taxId && (
                  <p className="text-ink-500">清关证件号：{order.shippingAddress.taxId}</p>
                )}
              </div>
            )}
            {order.note && (
              <div>
                <p className="text-ink-500">客户留言</p>
                <p>{order.note}</p>
              </div>
            )}
            {order.internalNote && (
              <div>
                <p className="text-ink-500">内部备注</p>
                <p>{order.internalNote}</p>
              </div>
            )}
          </section>

          <section className="card space-y-2 p-5 text-[13.5px]">
            <h2 className="text-[15px] font-medium">收款记录</h2>
            {order.payments.length === 0 ? (
              <p className="text-ink-500">暂无</p>
            ) : (
              order.payments.map((p) => (
                <div key={p.id} className="rounded-lg bg-clay-50 p-3">
                  <p className="flex justify-between">
                    <span>{p.methodCode}</span>
                    <span className="tabular-nums">{fmt(p.amountMinor)}</span>
                  </p>
                  <p className="text-[12.5px] text-ink-500">
                    {p.provider} · {p.status} · {formatDateTime(p.createdAt)}
                  </p>
                  {p.externalId && (
                    <p className="truncate text-[12px] text-ink-500">交易号 {p.externalId}</p>
                  )}
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
