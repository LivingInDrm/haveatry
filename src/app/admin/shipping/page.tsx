import { Save } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdminPage } from "@/lib/admin";
import { saveShippingMethod } from "@/app/admin/settings/actions";
import { CARRIERS } from "@/lib/shipping";
import { REGION_META, type RegionCode } from "@/lib/markets";

export const dynamic = "force-dynamic";

export default async function AdminShippingPage() {
  await requireAdminPage();
  const regions = await prisma.region.findMany({
    orderBy: { sortOrder: "asc" },
    include: { shippingMethods: { orderBy: { sortOrder: "asc" } } },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-[26px] tracking-tight">物流方案</h1>
        <p className="mt-0.5 text-[13px] text-ink-500">
          运费按「首 500g 基础价 + 每增加 500g 加价」计算，超过免邮门槛自动免运费。
        </p>
      </div>

      {regions.map((r) => (
        <section key={r.id} className="space-y-3">
          <h2 className="text-[16px] font-medium">
            {REGION_META[r.code as RegionCode]?.flag} {r.nameZh}
            <span className="ml-2 text-[13px] text-ink-500">
              免邮门槛 {(r.freeShippingMinor / 10 ** r.decimals).toFixed(r.decimals)} {r.currency}
            </span>
          </h2>

          <div className="grid gap-3 xl:grid-cols-2">
            {r.shippingMethods.map((m) => (
              <form key={m.id} action={saveShippingMethod} className="card space-y-3 p-5">
                <input type="hidden" name="id" value={m.id} />

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label">中文名</label>
                    <input name="nameZh" defaultValue={m.nameZh} className="input py-2 text-[13.5px]" />
                  </div>
                  <div>
                    <label className="label">前台展示名</label>
                    <input name="nameEn" defaultValue={m.nameEn} className="input py-2 text-[13.5px]" />
                  </div>
                  <div>
                    <label className="label">承运商</label>
                    <select name="carrierCode" defaultValue={m.carrierCode} className="input py-2 text-[13.5px]">
                      {CARRIERS.filter((c) => c.regions.includes(r.code as RegionCode)).map((c) => (
                        <option key={c.code} value={c.code}>{c.nameZh}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label">基础运费（{r.currency}）</label>
                    <input
                      name="base"
                      defaultValue={(m.baseMinor / 10 ** r.decimals).toFixed(r.decimals)}
                      inputMode="decimal"
                      className="input py-2 text-[13.5px]"
                    />
                  </div>
                  <div>
                    <label className="label">每 500g 加价</label>
                    <input
                      name="perHalfKg"
                      defaultValue={(m.perHalfKgMinor / 10 ** r.decimals).toFixed(r.decimals)}
                      inputMode="decimal"
                      className="input py-2 text-[13.5px]"
                    />
                  </div>
                  <div>
                    <label className="label">单独免邮门槛（0=跟随市场）</label>
                    <input
                      name="freeOver"
                      defaultValue={(m.freeOverMinor / 10 ** r.decimals).toFixed(r.decimals)}
                      inputMode="decimal"
                      className="input py-2 text-[13.5px]"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label">最短时效（天）</label>
                    <input name="minDays" defaultValue={m.minDays} inputMode="numeric" className="input py-2 text-[13.5px]" />
                  </div>
                  <div>
                    <label className="label">最长时效（天）</label>
                    <input name="maxDays" defaultValue={m.maxDays} inputMode="numeric" className="input py-2 text-[13.5px]" />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-[13.5px]">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" name="codSupported" defaultChecked={m.codSupported} className="h-4 w-4 accent-ink-900" />
                    支持货到付款
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" name="active" defaultChecked={m.active} className="h-4 w-4 accent-ink-900" />
                    启用
                  </label>
                  <button type="submit" className="btn-primary ml-auto px-4 py-2 text-[13px]">
                    <Save size={14} /> 保存
                  </button>
                </div>
              </form>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
