import { Save } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdminPage, formatDateTime } from "@/lib/admin";
import { saveSetting } from "@/app/admin/settings/actions";
import { isDemoPayments } from "@/lib/payments";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const session = await requireAdminPage();
  const [settings, admins, counts] = await Promise.all([
    prisma.setting.findMany(),
    prisma.adminUser.findMany({ orderBy: { createdAt: "asc" } }),
    Promise.all([
      prisma.product.count(),
      prisma.order.count(),
      prisma.customer.count(),
      prisma.region.count({ where: { active: true } }),
    ]),
  ]);

  const get = (key: string) => settings.find((s) => s.key === key)?.value ?? "";
  const [productCount, orderCount, customerCount, regionCount] = counts;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-[26px] tracking-tight">设置</h1>
        <p className="mt-0.5 text-[13px] text-ink-500">当前登录：{session.email}（{session.role}）</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <form action={saveSetting} className="card space-y-3 p-5">
          <h2 className="text-[15px] font-medium">店铺信息</h2>
          <div>
            <label className="label">店铺名称</label>
            <input name="store.name" defaultValue={get("store.name")} className="input py-2.5 text-[14px]" />
            <p className="mt-1 text-[12px] text-ink-500">
              前台展示名同时受环境变量 NEXT_PUBLIC_SITE_NAME 控制，部署时请一并更新。
            </p>
          </div>
          <div>
            <label className="label">客服邮箱</label>
            <input name="store.email" defaultValue={get("store.email")} className="input py-2.5 text-[14px]" />
          </div>
          <div>
            <label className="label">订阅优惠力度（%）</label>
            <input
              name="store.newsletterDiscount"
              defaultValue={get("store.newsletterDiscount")}
              inputMode="numeric"
              className="input py-2.5 text-[14px]"
            />
          </div>
          <button type="submit" className="btn-primary px-5 py-2 text-[13.5px]">
            <Save size={14} /> 保存
          </button>
        </form>

        <section className="card space-y-3 p-5">
          <h2 className="text-[15px] font-medium">运行状态</h2>
          <dl className="grid grid-cols-2 gap-3 text-[13.5px]">
            <div className="rounded-xl bg-clay-50 p-3">
              <dt className="text-ink-500">在售市场</dt>
              <dd className="text-[20px] font-medium">{regionCount}</dd>
            </div>
            <div className="rounded-xl bg-clay-50 p-3">
              <dt className="text-ink-500">商品</dt>
              <dd className="text-[20px] font-medium">{productCount}</dd>
            </div>
            <div className="rounded-xl bg-clay-50 p-3">
              <dt className="text-ink-500">订单</dt>
              <dd className="text-[20px] font-medium">{orderCount}</dd>
            </div>
            <div className="rounded-xl bg-clay-50 p-3">
              <dt className="text-ink-500">客户</dt>
              <dd className="text-[20px] font-medium">{customerCount}</dd>
            </div>
          </dl>
          <div className="rounded-xl bg-clay-50 p-3 text-[13px]">
            <p className="text-ink-500">收单模式</p>
            <p>{isDemoPayments() ? "演示网关（未配置真实收单密钥）" : "真实收单网关"}</p>
          </div>
        </section>

        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-3 text-[15px] font-medium">后台账号</h2>
          <table className="w-full text-[13.5px]">
            <thead className="text-left text-[12.5px] text-ink-500">
              <tr>
                <th className="pb-2 font-medium">姓名</th>
                <th className="pb-2 font-medium">邮箱</th>
                <th className="pb-2 font-medium">角色</th>
                <th className="pb-2 font-medium">最近登录</th>
              </tr>
            </thead>
            <tbody>
              {admins.map((a) => (
                <tr key={a.id} className="border-t border-clay-100">
                  <td className="py-2">{a.name}</td>
                  <td className="py-2 text-ink-500">{a.email}</td>
                  <td className="py-2">{a.role}</td>
                  <td className="py-2 text-ink-500">
                    {a.lastLoginAt ? formatDateTime(a.lastLoginAt) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[12.5px] text-ink-500">
            新增账号请使用 <code className="font-mono">npm run db:studio</code> 或在 seed 中添加；
            生产环境上线前务必修改默认密码并更换 AUTH_SECRET。
          </p>
        </section>
      </div>
    </div>
  );
}
