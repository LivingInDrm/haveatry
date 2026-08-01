"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Tag, X } from "lucide-react";

export function CouponForm({
  marketSlug,
  applied,
  labels,
}: {
  marketSlug: string;
  applied: string | null;
  /** appliedText 含 {code} 占位符 */
  labels: { title: string; apply: string; invalid: string; appliedText: string };
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  async function submit(value: string) {
    setBusy(true);
    setError(false);
    const res = await fetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "coupon", code: value, market: marketSlug }),
    })
      .then((r) => r.json())
      .catch(() => ({ couponError: "ERROR" }));

    if (res.couponError) setError(true);
    else setCode("");
    startTransition(() => router.refresh());
    setBusy(false);
  }

  if (applied) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-moss-50 px-3.5 py-2.5 text-[13.5px] text-moss-700">
        <Tag size={15} />
        <span className="flex-1">{labels.appliedText.replace("{code}", applied)}</span>
        <button type="button" onClick={() => submit("")} aria-label="remove" className="hover:text-ink-900">
          <X size={15} />
        </button>
      </div>
    );
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim()) submit(code.trim());
        }}
        className="flex gap-2"
      >
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder={labels.title}
          className="input py-2.5 text-[14px]"
        />
        <button type="submit" disabled={busy || !code.trim()} className="btn-secondary shrink-0 px-5 py-2.5 text-[14px]">
          {labels.apply}
        </button>
      </form>
      {error && <p className="mt-1.5 text-[12.5px] text-[#b5442f]">{labels.invalid}</p>}
    </div>
  );
}
