"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";

export type VariantOption = {
  id: string;
  label: string;
  priceLabel: string;
  stock: number;
};

export function AddToCart({
  marketSlug,
  optionName,
  variants,
  labels,
}: {
  marketSlug: string;
  optionName: string;
  variants: VariantOption[];
  labels: {
    add: string;
    adding: string;
    added: string;
    buyNow: string;
    outOfStock: string;
    quantity: string;
    /** 含 {n} 占位符 */
    lowStock: string;
    error: string;
  };
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(variants.find((v) => v.stock > 0)?.id ?? variants[0]?.id);
  const [qty, setQty] = useState(1);
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [, startTransition] = useTransition();

  const variant = variants.find((v) => v.id === selected) ?? variants[0];
  const soldOut = !variant || variant.stock <= 0;
  const max = Math.max(1, Math.min(variant?.stock ?? 1, 20));

  async function add(then?: "cart") {
    if (soldOut || state === "busy") return;
    setState("busy");
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add", variantId: selected, quantity: qty, market: marketSlug }),
      });
      if (!res.ok) throw new Error("failed");
      setState("done");
      startTransition(() => router.refresh());
      if (then === "cart") router.push(`/${marketSlug}/cart`);
      else setTimeout(() => setState("idle"), 2200);
    } catch {
      setState("error");
      setTimeout(() => setState("idle"), 2600);
    }
  }

  return (
    <div className="space-y-5">
      {variants.length > 1 && (
        <div>
          <p className="label">{optionName}</p>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setSelected(v.id);
                  setQty(1);
                }}
                disabled={v.stock <= 0}
                className={`rounded-xl border px-4 py-2.5 text-left text-[13.5px] transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  v.id === selected
                    ? "border-ink-900 bg-ink-900 text-white"
                    : "border-clay-200 bg-white hover:border-ink-900"
                }`}
              >
                <span className="block font-medium">{v.label}</span>
                <span className={v.id === selected ? "text-clay-200" : "text-ink-500"}>
                  {v.priceLabel}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <div>
          <p className="label">{labels.quantity}</p>
          <div className="inline-flex items-center rounded-full border border-clay-200 bg-white">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="grid h-10 w-10 place-items-center rounded-l-full text-ink-700 hover:bg-clay-100 disabled:opacity-40"
              disabled={qty <= 1}
              aria-label="-"
            >
              <Minus size={15} />
            </button>
            <span className="w-10 text-center text-[15px] font-medium tabular-nums">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(max, q + 1))}
              className="grid h-10 w-10 place-items-center rounded-r-full text-ink-700 hover:bg-clay-100 disabled:opacity-40"
              disabled={qty >= max}
              aria-label="+"
            >
              <Plus size={15} />
            </button>
          </div>
        </div>

        {!soldOut && variant.stock <= 8 && (
          <p className="self-end pb-2.5 text-[13px] font-medium text-[#b5442f]">
            {labels.lowStock.replace("{n}", String(variant.stock))}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={() => add()}
          disabled={soldOut || state === "busy"}
          className="btn-primary flex-1"
        >
          {soldOut ? (
            labels.outOfStock
          ) : state === "done" ? (
            <>
              <Check size={17} /> {labels.added}
            </>
          ) : state === "busy" ? (
            labels.adding
          ) : state === "error" ? (
            labels.error
          ) : (
            <>
              <ShoppingBag size={17} /> {labels.add}
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => add("cart")}
          disabled={soldOut || state === "busy"}
          className="btn-secondary flex-1"
        >
          {labels.buyNow}
        </button>
      </div>
    </div>
  );
}
