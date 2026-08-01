import { Save } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdminPage } from "@/lib/admin";
import { savePaymentMethod } from "@/app/admin/settings/actions";
import { isDemoPayments } from "@/lib/payments";
import { REGION_META, type RegionCode } from "@/lib/markets";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  await requireAdminPage();
  const regions = await prisma.region.findMany({
    orderBy: { sortOrder: "asc" },
    include: { paymentMethods: { orderBy: { sortOrder: "asc" } } },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-[26px] tracking-tight">收款方式</h1>
        <p className="mt-0.5 text-[13px] text-ink-500">
          每个市场独立配置。费率仅用于后台成本核算，不影响顾客支付金额。
        </p>
      </div>

      {isDemoPayments() && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13.5px] text-amber-900">
          当前运行在<strong>演示收单网关</strong>：会生成真实格式的 PayNow / PromptPay / QRIS
          收款码，但不会真正扣款，订单页提供「模拟支付」按钮。
          在 <code className="font-mono">.env</code> 配置 <code className="font-mono">STRIPE_SECRET_KEY</code>{" "}
          后自动切换为真实收单，模拟支付接口同时关闭。
        </div>
      )}

      {regions.map((r) => (
        <section key={r.id} className="space-y-3">
          <h2 className="text-[16px] font-medium">
            {REGION_META[r.code as RegionCode]?.flag} {r.nameZh}
            <span className="ml-2 text-[13px] text-ink-500">
              {r.codEnabled ? "已开放货到付款" : "未开放货到付款"}
            </span>
          </h2>

          <div className="grid gap-3 xl:grid-cols-2">
            {r.paymentMethods.map((m) => (
              <form key={m.id} action={savePaymentMethod} className="card space-y-3 p-5">
                <input type="hidden" name="id" value={m.id} />

                <div className="flex items-center gap-2">
                  <span className="text-[18px]">{m.icon}</span>
                  <span className="font-mono text-[12.5px] text-ink-500">{m.code}</span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label">后台名称</label>
                    <input name="nameZh" defaultValue={m.nameZh} className="input py-2 text-[13.5px]" />
                  </div>
                  <div>
                    <label className="label">前台展示名</label>
                    <input name="nameEn" defaultValue={m.nameEn} className="input py-2 text-[13.5px]" />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label">收单渠道</label>
                    <select name="provider" defaultValue={m.provider} className="input py-2 text-[13.5px]">
                      <option value="mock">mock（演示）</option>
                      <option value="stripe">stripe</option>
                      <option value="airwallex">airwallex</option>
                      <option value="cod">cod（货到付款）</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">支付形态</label>
                    <select name="flow" defaultValue={m.flow} className="input py-2 text-[13.5px]">
                      <option value="qr">扫码 QR</option>
                      <option value="redirect">跳转 redirect</option>
                      <option value="card">银行卡 card</option>
                      <option value="offline">线下 offline</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">费率（万分比）</label>
                    <input name="feeBps" defaultValue={m.feeBps} inputMode="numeric" className="input py-2 text-[13.5px]" />
                  </div>
                </div>

                <div>
                  <label className="label">前台提示文案</label>
                  <input name="hintEn" defaultValue={m.hintEn ?? ""} className="input py-2 text-[13.5px]" />
                </div>

                <div className="flex items-center gap-4 text-[13.5px]">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" name="active" defaultChecked={m.active} className="h-4 w-4 accent-ink-900" />
                    启用
                  </label>
                  <span className="text-ink-500">
                    折算费率 {(m.feeBps / 100).toFixed(2)}%
                  </span>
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
