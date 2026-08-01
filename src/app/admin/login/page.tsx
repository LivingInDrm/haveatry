import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session) redirect("/admin");

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-7 text-center">
          <p className="font-display text-[26px] font-semibold">
            {process.env.NEXT_PUBLIC_SITE_NAME || "Nestora"}
          </p>
          <p className="mt-1 text-[14px] text-ink-500">跨境独立站 · 商家后台</p>
        </div>

        <div className="card p-6">
          <AdminLoginForm />
        </div>

        <p className="mt-4 text-center text-[12.5px] text-ink-500">
          演示账号：admin@nestora.shop / admin12345
        </p>
      </div>
    </div>
  );
}
