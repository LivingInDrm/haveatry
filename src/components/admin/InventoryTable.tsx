"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { saveInventory } from "@/app/admin/products/actions";

export type InventoryRow = {
  id: string;
  product: string;
  sku: string;
  variant: string;
  warehouse: string;
  region: string;
  quantity: number;
  reserved: number;
  lowStockAt: number;
};

export function InventoryTable({ rows }: { rows: InventoryRow[] }) {
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function save(id: string) {
    const raw = edits[id];
    if (raw === undefined) return;
    setBusy(id);
    await saveInventory(id, Number(raw) || 0);
    setBusy(null);
    setDone(id);
    setTimeout(() => setDone((d) => (d === id ? null : d)), 1500);
    startTransition(() => router.refresh());
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] text-[13.5px]">
        <thead className="bg-clay-100 text-left text-[12.5px] text-ink-500">
          <tr>
            <th className="px-4 py-2.5 font-medium">商品</th>
            <th className="px-3 py-2.5 font-medium">SKU</th>
            <th className="px-3 py-2.5 font-medium">仓库</th>
            <th className="px-3 py-2.5 font-medium">服务市场</th>
            <th className="px-3 py-2.5 font-medium">占用</th>
            <th className="px-3 py-2.5 font-medium">可售</th>
            <th className="px-4 py-2.5 font-medium">在库数量</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const available = r.quantity - r.reserved;
            const low = available <= r.lowStockAt;
            return (
              <tr key={r.id} className="border-t border-clay-100 hover:bg-clay-50">
                <td className="max-w-[220px] truncate px-4 py-2">{r.product}</td>
                <td className="px-3 py-2 font-mono text-[12.5px] text-ink-500">{r.sku}</td>
                <td className="whitespace-nowrap px-3 py-2">{r.warehouse}</td>
                <td className="whitespace-nowrap px-3 py-2 text-ink-500">{r.region}</td>
                <td className="px-3 py-2 tabular-nums text-ink-500">{r.reserved}</td>
                <td className={`px-3 py-2 tabular-nums ${low ? "font-medium text-[#b5442f]" : ""}`}>
                  {available}
                  {low && <span className="ml-1 text-[11px]">低</span>}
                </td>
                <td className="px-4 py-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      value={edits[r.id] ?? String(r.quantity)}
                      onChange={(e) => setEdits((s) => ({ ...s, [r.id]: e.target.value }))}
                      onBlur={() => save(r.id)}
                      onKeyDown={(e) => e.key === "Enter" && save(r.id)}
                      inputMode="numeric"
                      className="w-20 rounded-lg border border-clay-200 px-2 py-1.5 text-right tabular-nums outline-none focus:border-ink-900"
                    />
                    {busy === r.id && <Loader2 size={14} className="animate-spin text-ink-500" />}
                    {done === r.id && <Check size={14} className="text-moss-600" />}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
