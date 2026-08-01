"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { deleteCoupon } from "@/app/admin/settings/actions";

export function DeleteCouponButton({ id, code }: { id: string; code: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        if (!window.confirm(`删除优惠券 ${code}？`)) return;
        setBusy(true);
        await deleteCoupon(id);
        setBusy(false);
        startTransition(() => router.refresh());
      }}
      className="text-ink-500 hover:text-[#b5442f]"
      aria-label="删除"
    >
      {busy ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
    </button>
  );
}
