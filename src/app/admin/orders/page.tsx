import Link from "next/link";
import { prisma } from "@/lib/db";
import {
  requireAdminPage, regionMoneyMap, ORDER_STATUS_ZH, PAYMENT_STATUS_ZH,
  STATUS_TONE, formatDateTime, cny, toCnyCents,
} from "@/lib/admin";
import { formatMinor } from "@/lib/money";
import { REGION_META } from "@/lib/markets";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

type Props = {
  searchParams: Promise<{ status?: string; region?: string; q?: string; page?: string; risk?: string }>;
};

export default async function AdminOrdersPage({ searchParams }: Props) {
  await requireAdminPage();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Prisma.OrderWhereInput = {};
  if (sp.status) where.status = sp.status;
  if (sp.risk === "1") where.riskScore = { gte: 50 };
  if (sp.q?.trim()) {
    const q = sp.q.trim();
    where.OR = [
      { number: { contains: q } },
      { email: { contains: q } },
      { phone: { contains: q } },
      { shippingAddress: { name: { contains: q } } },
    ];
  }

  const regions = await prisma.region.findMany({ orderBy: { sortOrder: "asc" } });
  if (sp.region) {
    const r = regions.find((x) => x.code === sp.region);
    if (r) where.regionId = r.id;
  }

  const [orders, total, money, statusCounts] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { placedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { region: true, shippingAddress: true, items: { take: 2 }, _count: { select: { items: true } } },
    }),
    prisma.order.count({ where }),
    regionMoneyMap(),
    prisma.order.groupBy({ by: ["status"], _count: true }),
  ]);

  const totalPages = Math.ceil(total / PAGE_SIZE);
  const countBy = new Map(statusCounts.map((s) => [s.status, s._count]));

  const query = (patch: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const merged = { status: sp.status, region: sp.region, q: sp.q, risk: sp.risk, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
    return `/admin/orders${params.toString() ? `?${params}` : ""}`;
  };

  const gmvCny = orders.reduce((s, o) => {
    const m = money.get(o.regionId);
    return s + (m ? toCnyCents(o.totalMinor, m.fxRate, m.decimals) : 0);
  }, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] tracking-tight">订单管理</h1>
          <p className="mt-0.5 text-[13px] text-ink-500">
            共 {total} 单 · 本页合计 {cny(gmvCny)}
          </p>
        </div>
        <form method="get" className="flex gap-2">
          {sp.status && <input type="hidden" name="status" value={sp.status} />}
          {sp.region && <input type="hidden" name="region" value={sp.region} />}
          <input
            name="q"
            defaultValue={sp.q ?? ""}
            placeholder="订单号 / 邮箱 / 手机号 / 收件人"
            className="input w-64 py-2 text-[13.5px]"
          />
          <button type="submit" className="btn-secondary px-4 py-2 text-[13.5px]">搜索</button>
        </form>
      </div>

      {/* 状态筛选 */}
      <div className="flex flex-wrap gap-1.5">
        <Link
          href={query({ status: undefined, page: undefined })}
          className={`chip border px-3 py-1.5 text-[12.5px] ${!sp.status ? "border-ink-900 bg-ink-900 text-white" : "border-clay-200 bg-white"}`}
        >
          全部
        </Link>
        {Object.entries(ORDER_STATUS_ZH).map(([key, label]) => (
          <Link
            key={key}
            href={query({ status: key, page: undefined })}
            className={`chip border px-3 py-1.5 text-[12.5px] ${sp.status === key ? "border-ink-900 bg-ink-900 text-white" : "border-clay-200 bg-white"}`}
          >
            {label}
            <span className="opacity-60">{countBy.get(key) ?? 0}</span>
          </Link>
        ))}
        <span className="mx-1 w-px bg-clay-200" />
        {regions.map((r) => (
          <Link
            key={r.id}
            href={query({ region: sp.region === r.code ? undefined : r.code, page: undefined })}
            className={`chip border px-3 py-1.5 text-[12.5px] ${sp.region === r.code ? "border-ink-900 bg-ink-900 text-white" : "border-clay-200 bg-white"}`}
          >
            {REGION_META[r.code as keyof typeof REGION_META]?.flag} {r.nameZh}
          </Link>
        ))}
        <Link
          href={query({ risk: sp.risk === "1" ? undefined : "1", page: undefined })}
          className={`chip border px-3 py-1.5 text-[12.5px] ${sp.risk === "1" ? "border-amber-600 bg-amber-600 text-white" : "border-clay-200 bg-white"}`}
        >
          高风险
        </Link>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-[13.5px]">
            <thead className="bg-clay-100 text-left text-[12.5px] text-ink-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">订单号</th>
                <th className="px-3 py-2.5 font-medium">收件人</th>
                <th className="px-3 py-2.5 font-medium">市场</th>
                <th className="px-3 py-2.5 font-medium">商品</th>
                <th className="px-3 py-2.5 font-medium">金额</th>
                <th className="px-3 py-2.5 font-medium">支付</th>
                <th className="px-3 py-2.5 font-medium">状态</th>
                <th className="px-4 py-2.5 font-medium">下单时间</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const m = money.get(o.regionId)!;
                return (
                  <tr key={o.id} className="border-t border-clay-100 hover:bg-clay-50">
                    <td className="px-4 py-3">
                      <Link href={`/admin/orders/${o.id}`} className="font-medium hover:underline">
                        {o.number}
                      </Link>
                      {o.riskScore >= 50 && (
                        <span className="ml-1.5 chip bg-amber-100 text-amber-800">风险 {o.riskScore}</span>
                      )}
                    </td>
                    <td className="max-w-[140px] truncate px-3 py-3">
                      {o.shippingAddress?.name ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {REGION_META[o.region.code as keyof typeof REGION_META]?.flag} {o.region.nameZh}
                    </td>
                    <td className="max-w-[220px] truncate px-3 py-3 text-ink-500">
                      {o.items.map((i) => i.nameSnapshot).join(", ")}
                      {o._count.items > 2 && ` 等 ${o._count.items} 件`}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                      {formatMinor(o.totalMinor, m)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-ink-500">
                      {o.paymentMethodCode === "cod" ? "货到付款" : o.paymentMethodCode}
                      <span className="ml-1 text-[11.5px]">
                        （{PAYMENT_STATUS_ZH[o.paymentStatus] ?? o.paymentStatus}）
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`chip ${STATUS_TONE[o.status] ?? "bg-clay-100"}`}>
                        {ORDER_STATUS_ZH[o.status] ?? o.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-500">
                      {formatDateTime(o.placedAt)}
                    </td>
                  </tr>
                );
              })}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-16 text-center text-ink-500">
                    没有符合条件的订单
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {totalPages > 1 && (
        <nav className="flex justify-center gap-1.5">
          {Array.from({ length: Math.min(totalPages, 12) }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={query({ page: String(n) })}
              className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2.5 text-[13px] ${
                n === page ? "bg-ink-900 text-white" : "bg-white hover:bg-clay-100"
              }`}
            >
              {n}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
