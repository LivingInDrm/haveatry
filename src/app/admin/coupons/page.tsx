import { Save } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdminPage, cny, formatDate } from "@/lib/admin";
import { saveCoupon } from "@/app/admin/settings/actions";
import { DeleteCouponButton } from "@/components/admin/DeleteCouponButton";
import { REGION_META, type RegionCode } from "@/lib/markets";

export const dynamic = "force-dynamic";

const TYPE_ZH: Record<string, string> = {
  percent: "百分比折扣",
  fixed: "固定金额",
  free_shipping: "免运费",
};

export default async function AdminCouponsPage() {
  await requireAdminPage();
  const [coupons, regions] = await Promise.all([
    prisma.coupon.findMany({ orderBy: { createdAt: "desc" }, include: { regions: true } }),
    prisma.region.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-[26px] tracking-tight">优惠券</h1>
        <p className="mt-0.5 text-[13px] text-ink-500">
          门槛与固定金额以人民币设置，前台按各市场汇率自动换算。
        </p>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-[13.5px]">
            <thead className="bg-clay-100 text-left text-[12.5px] text-ink-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">优惠码</th>
                <th className="px-3 py-2.5 font-medium">类型 / 力度</th>
                <th className="px-3 py-2.5 font-medium">门槛</th>
                <th className="px-3 py-2.5 font-medium">适用市场</th>
                <th className="px-3 py-2.5 font-medium">已用 / 上限</th>
                <th className="px-3 py-2.5 font-medium">截止</th>
                <th className="px-4 py-2.5 font-medium">状态</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.id} className="border-t border-clay-100">
                  <td className="px-4 py-2.5 font-mono font-medium">{c.code}</td>
                  <td className="px-3 py-2.5">
                    {TYPE_ZH[c.type] ?? c.type}
                    {c.type === "percent" && ` · ${c.value}%`}
                    {c.type === "fixed" && ` · ${cny(c.value)}`}
                  </td>
                  <td className="px-3 py-2.5 text-ink-500">
                    {c.minSubtotalCny > 0 ? `满 ${cny(c.minSubtotalCny)}` : "无门槛"}
                  </td>
                  <td className="px-3 py-2.5">
                    {c.regions.length === 0
                      ? "全部"
                      : regions
                          .filter((r) => c.regions.some((x) => x.regionId === r.id))
                          .map((r) => REGION_META[r.code as RegionCode]?.flag)
                          .join(" ")}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">
                    {c.usedCount} / {c.usageLimit || "∞"}
                  </td>
                  <td className="px-3 py-2.5 text-ink-500">
                    {c.endsAt ? formatDate(c.endsAt) : "—"}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className={`chip ${c.active ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-600"}`}>
                        {c.active ? "启用" : "停用"}
                      </span>
                      <DeleteCouponButton id={c.id} code={c.code} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <form action={saveCoupon} className="card space-y-4 p-5">
        <h2 className="text-[15px] font-medium">新建优惠券</h2>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label">优惠码</label>
            <input name="code" required placeholder="NEWYEAR20" className="input py-2.5 font-mono text-[13.5px]" />
          </div>
          <div>
            <label className="label">类型</label>
            <select name="type" defaultValue="percent" className="input py-2.5 text-[13.5px]">
              <option value="percent">百分比折扣</option>
              <option value="fixed">固定金额（¥）</option>
              <option value="free_shipping">免运费</option>
            </select>
          </div>
          <div>
            <label className="label">力度（% 或 ¥）</label>
            <input name="value" defaultValue="10" inputMode="decimal" className="input py-2.5 text-[13.5px]" />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="label">最低消费（¥）</label>
            <input name="minSubtotal" defaultValue="0" inputMode="decimal" className="input py-2.5 text-[13.5px]" />
          </div>
          <div>
            <label className="label">最高优惠（¥，0 不限）</label>
            <input name="maxDiscount" defaultValue="0" inputMode="decimal" className="input py-2.5 text-[13.5px]" />
          </div>
          <div>
            <label className="label">总使用上限（0 不限）</label>
            <input name="usageLimit" defaultValue="0" inputMode="numeric" className="input py-2.5 text-[13.5px]" />
          </div>
          <div>
            <label className="label">截止日期</label>
            <input name="endsAt" type="date" className="input py-2.5 text-[13.5px]" />
          </div>
        </div>

        <div>
          <label className="label">适用市场（都不勾选 = 全部市场）</label>
          <div className="flex flex-wrap gap-4 text-[13.5px]">
            {regions.map((r) => (
              <label key={r.id} className="flex items-center gap-2">
                <input type="checkbox" name={`region_${r.code}`} className="h-4 w-4 accent-ink-900" />
                {REGION_META[r.code as RegionCode]?.flag} {r.nameZh}
              </label>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-[13.5px]">
            <input type="checkbox" name="active" defaultChecked className="h-4 w-4 accent-ink-900" />
            立即启用
          </label>
          <input type="hidden" name="perCustomer" value="1" />
          <button type="submit" className="btn-primary ml-auto px-5 py-2 text-[13.5px]">
            <Save size={14} /> 创建
          </button>
        </div>
      </form>
    </div>
  );
}
