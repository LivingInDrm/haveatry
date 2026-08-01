import { prisma } from "@/lib/db";
import { requireAdminPage, cny, toCnyCents, regionMoneyMap, formatDate } from "@/lib/admin";
import { REGION_META, type RegionCode } from "@/lib/markets";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdminPage();
  const sp = await searchParams;
  const q = sp.q?.trim();

  const money = await regionMoneyMap();

  // 以邮箱聚合下单记录：游客下单也能统计到
  const orders = await prisma.order.findMany({
    where: {
      status: { not: "cancelled" },
      ...(q ? { OR: [{ email: { contains: q } }, { phone: { contains: q } }] } : {}),
    },
    select: {
      email: true,
      phone: true,
      regionId: true,
      totalMinor: true,
      decimals: true,
      placedAt: true,
      shippingAddress: { select: { name: true } },
    },
    orderBy: { placedAt: "desc" },
    take: 2000,
  });

  type Row = {
    email: string;
    name: string;
    phone: string;
    region: string;
    orders: number;
    gmvCny: number;
    last: Date;
  };
  const map = new Map<string, Row>();
  for (const o of orders) {
    const m = money.get(o.regionId);
    const cur = map.get(o.email) ?? {
      email: o.email,
      name: o.shippingAddress?.name ?? "—",
      phone: o.phone,
      region: m?.code ?? "",
      orders: 0,
      gmvCny: 0,
      last: o.placedAt,
    };
    cur.orders += 1;
    cur.gmvCny += m ? toCnyCents(o.totalMinor, m.fxRate, o.decimals) : 0;
    if (o.placedAt > cur.last) cur.last = o.placedAt;
    map.set(o.email, cur);
  }

  const rows = [...map.values()].sort((a, b) => b.gmvCny - a.gmvCny).slice(0, 200);
  const subscribers = await prisma.customer.count({ where: { subscribed: true } });
  const repeatRate = rows.length
    ? Math.round((rows.filter((r) => r.orders > 1).length / rows.length) * 100)
    : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] tracking-tight">客户</h1>
          <p className="mt-0.5 text-[13px] text-ink-500">
            {rows.length} 位下单客户 · 复购率 {repeatRate}% · 订阅邮件 {subscribers} 人
          </p>
        </div>
        <form method="get" className="flex gap-2">
          <input
            name="q"
            defaultValue={sp.q ?? ""}
            placeholder="邮箱或手机号"
            className="input w-56 py-2 text-[13.5px]"
          />
          <button type="submit" className="btn-secondary px-4 py-2 text-[13.5px]">搜索</button>
        </form>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13.5px]">
            <thead className="bg-clay-100 text-left text-[12.5px] text-ink-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">客户</th>
                <th className="px-3 py-2.5 font-medium">联系方式</th>
                <th className="px-3 py-2.5 font-medium">市场</th>
                <th className="px-3 py-2.5 font-medium">订单数</th>
                <th className="px-3 py-2.5 font-medium">累计消费</th>
                <th className="px-4 py-2.5 font-medium">最近下单</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.email} className="border-t border-clay-100 hover:bg-clay-50">
                  <td className="max-w-[160px] truncate px-4 py-2.5">{r.name}</td>
                  <td className="px-3 py-2.5 text-ink-500">
                    <span className="block truncate">{r.email}</span>
                    <span className="block text-[12px]">{r.phone}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {REGION_META[r.region as RegionCode]?.flag} {REGION_META[r.region as RegionCode]?.zh}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">
                    {r.orders}
                    {r.orders > 1 && <span className="ml-1.5 chip bg-moss-100 text-moss-700">复购</span>}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">{cny(r.gmvCny)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-ink-500">{formatDate(r.last)}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-16 text-center text-ink-500">暂无数据</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
