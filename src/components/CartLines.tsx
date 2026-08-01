"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Minus, Plus, Trash2 } from "lucide-react";
import { imageUrl } from "@/lib/image";

export type CartLineView = {
  id: string;
  slug: string;
  name: string;
  variantLabel: string;
  categorySlug: string;
  colorHex: string;
  imageSeed: string;
  quantity: number;
  maxQty: number;
  unitPriceLabel: string;
  lineTotalLabel: string;
};

export function CartLines({
  marketSlug,
  lines,
  labels,
}: {
  marketSlug: string;
  lines: CartLineView[];
  labels: { remove: string; qty: string; each: string };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function mutate(action: "update" | "remove", itemId: string, quantity?: number) {
    setBusy(itemId);
    await fetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, itemId, quantity, market: marketSlug }),
    }).catch(() => {});
    startTransition(() => router.refresh());
    setBusy(null);
  }

  return (
    <ul className="divide-y divide-clay-200 overflow-hidden rounded-2xl bg-white">
      {lines.map((line) => (
        <li key={line.id} className={`flex gap-4 p-4 transition ${busy === line.id ? "opacity-50" : ""}`}>
          <Link href={`/${marketSlug}/p/${line.slug}`} className="shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl({
                kind: line.categorySlug,
                seed: line.imageSeed,
                color: line.colorHex,
                size: 200,
              })}
              alt={line.name}
              width={96}
              height={96}
              className="h-24 w-24 rounded-xl bg-clay-100 object-cover"
            />
          </Link>

          <div className="flex min-w-0 flex-1 flex-col">
            <Link
              href={`/${marketSlug}/p/${line.slug}`}
              className="line-clamp-2 text-[15px] font-medium hover:underline"
            >
              {line.name}
            </Link>
            <p className="mt-0.5 text-[13px] text-ink-500">{line.variantLabel}</p>
            <p className="text-[13px] text-ink-500">
              {line.unitPriceLabel} {labels.each}
            </p>

            <div className="mt-auto flex items-center gap-3 pt-2">
              <div className="inline-flex items-center rounded-full border border-clay-200">
                <button
                  type="button"
                  onClick={() => mutate("update", line.id, line.quantity - 1)}
                  className="grid h-8 w-8 place-items-center rounded-l-full hover:bg-clay-100"
                  aria-label="-"
                >
                  <Minus size={13} />
                </button>
                <span className="w-8 text-center text-[14px] tabular-nums">{line.quantity}</span>
                <button
                  type="button"
                  onClick={() => mutate("update", line.id, line.quantity + 1)}
                  disabled={line.quantity >= line.maxQty}
                  className="grid h-8 w-8 place-items-center rounded-r-full hover:bg-clay-100 disabled:opacity-40"
                  aria-label="+"
                >
                  <Plus size={13} />
                </button>
              </div>
              <button
                type="button"
                onClick={() => mutate("remove", line.id)}
                className="flex items-center gap-1 text-[13px] text-ink-500 hover:text-[#b5442f]"
              >
                <Trash2 size={14} />
                {labels.remove}
              </button>
            </div>
          </div>

          <p className="shrink-0 text-[15px] font-semibold">{line.lineTotalLabel}</p>
        </li>
      ))}
    </ul>
  );
}
