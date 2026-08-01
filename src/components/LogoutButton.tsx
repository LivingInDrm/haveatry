"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export function LogoutButton({ label }: { label: string }) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  return (
    <button
      type="button"
      onClick={async () => {
        await fetch("/api/account", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "logout" }),
        }).catch(() => {});
        startTransition(() => router.refresh());
      }}
      className="btn-ghost text-[14px]"
    >
      <LogOut size={15} />
      {label}
    </button>
  );
}
