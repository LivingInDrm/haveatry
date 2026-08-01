import Link from "next/link";
import { AlertTriangle, ArrowUpRight } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdminPage, cny, toCnyCents, regionMoneyMap, ORDER_STATUS_ZH, STATUS_TONE, formatDate } from "@/lib/admin";
import { AreaChart, BarList, StatCard } from "@/components/admin/Charts";
import { formatMinor } from "@/lib/money";
import { REGION_META } from "@/lib/markets";

export const dynamic = "force-dynamic";

const DAYS = 30;

export default async function AdminDashboard() {
  await requireAdminPage();

  const since = new Date(Date.now() - DAYS * 86400_000);
  const prevSince = new Date(Date.now() - DAYS * 2 * 86400_000);
  const money = await regionMoneyMap();

  const [orders, prevOrders, pendingCount, lowStock, riskyOrders, recent, topItems] = await Promise.all([
    prisma.order.findMany({
      where: { placedAt: { gte: since }, status: { not: "cancelled" } },
      select: { regionId: true, totalMinor: true, placedAt: true, paymentMethodCode: true },
    }),
    prisma.order.findMany({
      where: { placedAt: { gte: prevSince, lt: since }, status: { not: "cancelled" } },
      select: { regionId: true, totalMinor: true },
    }),
    prisma.order.count({ where: { status: "paid", fulfillStatus: "unfulfilled" } }),
    prisma.inventory.findMany({
      where: { regionId: { not: null } },
      include: {
        variant: { include: { product: { select: { nameZh: true, slug: true } } } },
        region: true,
      },
    }),
    prisma.order.findMany({
      where: { riskScore: { gte: 50 }, status: { in: ["pending", "paid"] } },
      orderBy: { placedAt: "desc" },
      take: 5,
      include: { region: true },
    }),
    prisma.order.findMany({
      orderBy: { placedAt: "desc" },
      take: 8,
      include: { region: true, items: { take: 2 } },
    }),
    prisma.orderItem.groupBy({
      by: ["productId"],
      where: { order: { placedAt: { gte: since }, status: { not: "cancelled" } } },
      _sum: { quantity: true, costCny: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 6,
    }),
  ]);

  // ---- GMV（统一折算人民币）----
  const gmvCny = orders.reduce((s, o) => {
    const m = money.get(o.regionId);
    return s + (m ? toCnyCents(o.totalMinor, m.fxRate, m.decimals) : 0);
  }, 0);
  const prevGmvCny = prevOrders.reduce((s, o) => {
    const m = money.get(o.regionId);
    return s + (m ? toCnyCents(o.totalMinor, m.fxRate, m.decimals) : 0);
  }, 0);
  const growth = prevGmvCny > 0 ? ((gmvCny - prevGmvCny) / prevGmvCny) * 100 : 0;
  const aov = orders.length > 0 ? Math.round(gmvCny / orders.length) : 0;
  const codShare = orders.length
    ? Math.round((orders.filter((o) => o.paymentMethodCode === "cod").length / orders.length) * 100)
    : 0;

  // ---- 每日趋势 ----
  const buckets = new Map<string, number>();
  for (let i = DAYS - 1; i >= 0; i--) {
    buckets.set(formatDate(new Date(Date.now() - i * 86400_000)), 0);
  }
  for (const o of orders) {
    const key = formatDate(o.placedAt);
    const m = money.get(o.regionId);
    if (buckets.has(key) && m) {
      buckets.set(key, buckets.get(key)! + toCnyCents(o.totalMinor, m.fxRate, m.decimals));
    }
  }
  const series = [...buckets.values()];
  const seriesLabels = [...buckets.keys()].map((d) => d.slice(5));

  // ---- 分市场 ----
  const byRegion = new Map<string, { cny: number; count: number }>();
  for (const o of orders) {
    const m = money.get(o.regionId);
    if (!m) continue;
    const cur = byRegion.get(m.code) ?? { cny: 0, count: 0 };
    cur.cny += toCnyCents(o.totalMinor, m.fxRate, m.decimals);
    cur.count += 1;
    byRegion.set(m.code, cur);
  }
  const regionBars = [...byRegion.entries()]
    .sort((a, b) => b[1].cny - a[1].cny)
    .map(([code, v]) => ({
      label: `${REGION_META[code as keyof typeof REGION_META]?.flag ?? ""} ${REGION_META[code as keyof typeof REGION_META]?.zh ?? code}`,
      value: v.cny,
      display: cny(v.cny),
      hint: `${v.count} 单`,
    }));

  // ---- 毛利 ----
  const soldItems = await prisma.orderItem.findMany({
    where: { order: { placedAt: { gte: since }, status: { not: "cancelled" } } },
    select: { quantity: true, costCny: true, totalMinor: true, order: { select: { regionId: true } } },
  });
  const revenueCny = soldItems.reduce((s, i) => {
    const m = money.get(i.order.regionId);
    return s + (m ? toCnyCents(i.totalMinor, m.fxRate, m.decimals) : 0);
  }, 0);
  const costCny = soldItems.reduce((s, i) => s + i.costCny * i.quantity, 0);
  const marginPct = revenueCny > 0 ? Math.round(((revenueCny - costCny) / revenueCny) * 100) : 0;

  // ---- 低库存 ----
  const lowStockRows = lowStock
    .filter((i) => i.quantity - i.reserved <= i.lowStockAt)
    .sort((a, b) => a.quantity - a.reserved - (b.quantity - b.reserved))
    .slice(0, 6);

  const topProducts = await prisma.product.findMany({
    where: { id: { in: topItems.map((t) => t.productId) } },
    select: { id: true, nameZh: true, sku: true },
  });
  const topMap = new Map(topProducts.map((p) => [p.id, p]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] tracking-tight">经营看板</h1>
          <p className="mt-0.5 text-[13px] text-ink-500">近 {DAYS} 天 · 金额统一折算人民币</p>
        </div>
        <Link href="/admin/orders" className="btn-secondary px-4 py-2 text-[13.5px]">
          待发货 {pendingCount} 单
          <ArrowUpRight size={14} />
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="GMV"
          value={cny(gmvCny)}
          sub={`环比 ${growth >= 0 ? "+" : ""}${growth.toFixed(1)}%`}
          tone={growth >= 0 ? "good" : "warn"}
        />
        <StatCard label="订单数" value={String(orders.length)} sub={`待发货 ${pendingCount}`} />
        <StatCard label="客单价" value={cny(aov)} />
        <StatCard label="毛利率" value={`${marginPct}%`} sub={`成本 ${cny(costCny)}`} />
        <StatCard
          label="货到付款占比"
          value={`${codShare}%`}
          sub="COD 拒收风险需关注"
          tone={codShare > 45 ? "warn" : "default"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section className="card p-5">
          <h2 className="mb-3 text-[15px] font-medium">销售趋势</h2>
          <AreaChart points={series} labels={seriesLabels} format={cny} />
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-[15px] font-medium">分市场表现</h2>
          {regionBars.length ? <BarList items={regionBars} /> : <p className="text-[13px] text-ink-500">暂无数据</p>}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 text-[15px] font-medium">热销商品</h2>
          <BarList
            items={topItems.map((t) => ({
              label: topMap.get(t.productId)?.nameZh ?? t.productId,
              value: t._sum.quantity ?? 0,
              display: `${t._sum.quantity ?? 0} 件`,
              hint: topMap.get(t.productId)?.sku,
            }))}
          />
        </section>

        <section className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-[15px] font-medium">
            <AlertTriangle size={15} className="text-amber-600" />
            需要处理
          </h2>
          <div className="space-y-4 text-[13.5px]">
            <div>
              <p className="mb-1.5 text-[12.5px] text-ink-500">海外仓低库存</p>
              {lowStockRows.length === 0 ? (
                <p className="text-ink-500">库存充足</p>
              ) : (
                <ul className="space-y-1">
                  {lowStockRows.map((i) => (
                    <li key={i.id} className="flex justify-between gap-3">
                      <span className="truncate">
                        {i.variant.product.nameZh}
                        <span className="text-ink-500">
                          {" "}
                          {i.variant.optionValue} · {i.region?.nameZh}
                        </span>
                      </span>
                      <span className="shrink-0 font-medium text-[#b5442f]">
                        剩 {i.quantity - i.reserved}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <p className="mb-1.5 text-[12.5px] text-ink-500">高风险订单（建议人工确认）</p>
              {riskyOrders.length === 0 ? (
                <p className="text-ink-500">暂无</p>
              ) : (
                <ul className="space-y-1">
                  {riskyOrders.map((o) => (
                    <li key={o.id}>
                      <Link href={`/admin/orders/${o.id}`} className="flex justify-between gap-3 hover:underline">
                        <span className="truncate">
                          {o.number}
                          <span className="text-ink-500"> · {o.region.nameZh}</span>
                        </span>
                        <span className="shrink-0 text-amber-700">风险 {o.riskScore}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between p-5 pb-3">
          <h2 className="text-[15px] font-medium">最新订单</h2>
          <Link href="/admin/orders" className="text-[13px] text-ink-500 hover:text-ink-900">
            全部 →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-[13.5px]">
            <thead className="bg-clay-100 text-left text-[12.5px] text-ink-500">
              <tr>
                <th className="px-5 py-2 font-medium">订单号</th>
                <th className="px-3 py-2 font-medium">市场</th>
                <th className="px-3 py-2 font-medium">商品</th>
                <th className="px-3 py-2 font-medium">金额</th>
                <th className="px-3 py-2 font-medium">状态</th>
                <th className="px-5 py-2 font-medium">时间</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((o) => {
                const m = money.get(o.regionId)!;
                return (
                  <tr key={o.id} className="border-t border-clay-100 hover:bg-clay-50">
                    <td className="px-5 py-2.5">
                      <Link href={`/admin/orders/${o.id}`} className="font-medium hover:underline">
                        {o.number}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5">
                      {REGION_META[o.region.code as keyof typeof REGION_META]?.flag} {o.region.nameZh}
                    </td>
                    <td className="max-w-[220px] truncate px-3 py-2.5 text-ink-500">
                      {o.items.map((i) => i.nameSnapshot).join(", ")}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums">{formatMinor(o.totalMinor, m)}</td>
                    <td className="px-3 py-2.5">
                      <span className={`chip ${STATUS_TONE[o.status] ?? "bg-clay-100"}`}>
                        {ORDER_STATUS_ZH[o.status] ?? o.status}
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-ink-500">{formatDate(o.placedAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
