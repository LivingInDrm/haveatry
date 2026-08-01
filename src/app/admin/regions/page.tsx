import { prisma } from "@/lib/db";
import { requireAdminPage } from "@/lib/admin";
import { saveRegion } from "@/app/admin/settings/actions";
import { REGION_META, marketsForRegion, type RegionCode } from "@/lib/markets";
import { Save } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminRegionsPage() {
  await requireAdminPage();
  const regions = await prisma.region.findMany({ orderBy: { sortOrder: "asc" } });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-[26px] tracking-tight">市场与定价</h1>
        <p className="mt-0.5 text-[13px] text-ink-500">
          汇率、税率、免邮门槛与货到付款规则。修改后立即对前台生效。
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {regions.map((r) => {
          const meta = REGION_META[r.code as RegionCode];
          const markets = marketsForRegion(r.code as RegionCode);
          return (
            <form key={r.id} action={saveRegion} className="card space-y-3 p-5">
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="decimals" value={r.decimals} />

              <div className="flex items-center gap-2">
                <span className="text-[20px]">{meta.flag}</span>
                <h2 className="text-[16px] font-medium">
                  {r.nameZh} <span className="text-ink-500">· {r.currency}</span>
                </h2>
                <span className="ml-auto text-[12px] text-ink-500">
                  {markets.map((m) => m.slug).join(" / ")}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="label">汇率（1 CNY =）</label>
                  <input name="fxRate" defaultValue={r.fxRate} inputMode="decimal" className="input py-2 text-[13.5px]" />
                </div>
                <div>
                  <label className="label">税名</label>
                  <input name="taxName" defaultValue={r.taxName} className="input py-2 text-[13.5px]" />
                </div>
                <div>
                  <label className="label">税率（%）</label>
                  <input
                    name="taxRate"
                    defaultValue={(r.taxRate * 100).toFixed(2)}
                    inputMode="decimal"
                    className="input py-2 text-[13.5px]"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="label">免邮门槛（{r.currency}）</label>
                  <input
                    name="freeShipping"
                    defaultValue={(r.freeShippingMinor / 10 ** r.decimals).toFixed(r.decimals)}
                    inputMode="decimal"
                    className="input py-2 text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="label">COD 手续费</label>
                  <input
                    name="codFee"
                    defaultValue={(r.codFeeMinor / 10 ** r.decimals).toFixed(r.decimals)}
                    inputMode="decimal"
                    className="input py-2 text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="label">COD 金额上限</label>
                  <input
                    name="codMax"
                    defaultValue={(r.codMaxMinor / 10 ** r.decimals).toFixed(r.decimals)}
                    inputMode="decimal"
                    className="input py-2 text-[13.5px]"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">客服渠道</label>
                  <input name="supportChannel" defaultValue={r.supportChannel ?? ""} className="input py-2 text-[13.5px]" />
                </div>
                <div>
                  <label className="label">客服号码</label>
                  <input name="supportPhone" defaultValue={r.supportPhone ?? ""} className="input py-2 text-[13.5px]" />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-[13.5px]">
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="taxInclusive" defaultChecked={r.taxInclusive} className="h-4 w-4 accent-ink-900" />
                  价格含税展示
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="codEnabled" defaultChecked={r.codEnabled} className="h-4 w-4 accent-ink-900" />
                  开放货到付款
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="active" defaultChecked={r.active} className="h-4 w-4 accent-ink-900" />
                  市场启用
                </label>
                <button type="submit" className="btn-primary ml-auto px-4 py-2 text-[13px]">
                  <Save size={14} /> 保存
                </button>
              </div>
            </form>
          );
        })}
      </div>
    </div>
  );
}
