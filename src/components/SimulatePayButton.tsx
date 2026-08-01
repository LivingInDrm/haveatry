"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Wand2 } from "lucide-react";

/** 演示模式下模拟收单回调，方便完整走通下单流程 */
export function SimulatePayButton({ orderNumber, label }: { orderNumber: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/payments/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderNumber }),
        }).catch(() => {});
        startTransition(() => router.refresh());
        setBusy(false);
      }}
      className="inline-flex items-center gap-2 rounded-full border border-dashed border-clay-400 px-4 py-2 text-[13px] text-ink-500 transition hover:border-ink-900 hover:text-ink-900 disabled:opacity-50"
    >
      {busy ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
      {label}
    </button>
  );
}
