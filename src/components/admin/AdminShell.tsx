"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, ShoppingCart, Package, Boxes, Users, Ticket, Globe2,
  Truck, CreditCard, Settings, LogOut, Menu, X, ExternalLink,
} from "lucide-react";

const NAV = [
  { href: "/admin", label: "经营看板", icon: LayoutDashboard, exact: true },
  { href: "/admin/orders", label: "订单管理", icon: ShoppingCart },
  { href: "/admin/products", label: "商品管理", icon: Package },
  { href: "/admin/inventory", label: "库存管理", icon: Boxes },
  { href: "/admin/customers", label: "客户", icon: Users },
  { href: "/admin/coupons", label: "优惠券", icon: Ticket },
  { href: "/admin/regions", label: "市场与定价", icon: Globe2 },
  { href: "/admin/shipping", label: "物流方案", icon: Truck },
  { href: "/admin/payments", label: "收款方式", icon: CreditCard },
  { href: "/admin/settings", label: "设置", icon: Settings },
];

export function AdminShell({
  session,
  children,
}: {
  session: { name: string; email: string; role: string };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname.startsWith(href);

  const nav = (
    <nav className="space-y-0.5">
      {NAV.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          data-active={isActive(item.href, item.exact)}
          className="admin-nav-link"
          onClick={() => setOpen(false)}
        >
          <item.icon size={16} strokeWidth={1.75} />
          {item.label}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-clay-50">
      {/* 侧边栏 */}
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col bg-ink-900 p-4 lg:flex">
        <Link href="/admin" className="mb-6 block px-2">
          <span className="font-display text-[19px] font-semibold text-white">
            {process.env.NEXT_PUBLIC_SITE_NAME || "Nestora"}
          </span>
          <span className="block text-[11.5px] text-clay-200/60">跨境独立站后台</span>
        </Link>
        {nav}
        <div className="mt-auto space-y-1 border-t border-white/10 pt-3">
          <Link href="/" target="_blank" className="admin-nav-link">
            <ExternalLink size={16} strokeWidth={1.75} />
            查看前台
          </Link>
          <div className="px-3 py-2 text-[12px] text-clay-200/60">
            {session.name} · {session.role}
          </div>
          <button
            type="button"
            onClick={async () => {
              await fetch("/api/admin/logout", { method: "POST" });
              router.push("/admin/login");
              router.refresh();
            }}
            className="admin-nav-link w-full"
          >
            <LogOut size={16} strokeWidth={1.75} />
            退出登录
          </button>
        </div>
      </aside>

      {/* 移动端抽屉 */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-64 animate-slide-in bg-ink-900 p-4">
            <div className="mb-6 flex items-center justify-between px-2">
              <span className="font-display text-[18px] font-semibold text-white">后台</span>
              <button type="button" onClick={() => setOpen(false)} className="text-white">
                <X size={20} />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-56">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-clay-200 bg-clay-50/95 px-4 backdrop-blur lg:hidden">
          <button type="button" onClick={() => setOpen(true)} aria-label="菜单">
            <Menu size={20} />
          </button>
          <span className="font-display text-[17px] font-semibold">商家后台</span>
        </header>
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
