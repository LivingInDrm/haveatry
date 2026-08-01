import type { Metadata } from "next";
import { headers } from "next/headers";
import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: "商家后台",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();
  const pathname = (await headers()).get("x-pathname") ?? "";

  // 登录页不套壳
  if (pathname.startsWith("/admin/login") || !session) {
    return <div className="min-h-screen bg-clay-50">{children}</div>;
  }

  return (
    <AdminShell session={{ name: session.name, email: session.email, role: session.role }}>
      {children}
    </AdminShell>
  );
}
