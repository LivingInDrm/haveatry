"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2 } from "lucide-react";
import { addVariant, deleteVariant } from "@/app/admin/products/actions";

export type VariantRow = {
  id: string;
  sku: string;
  optionValue: string;
  optionValueEn: string;
  priceDeltaCny: number;
  stock: number;
  active: boolean;
};

export function VariantManager({
  productId,
  optionName,
  variants,
}: {
  productId: string;
  optionName: string;
  variants: VariantRow[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [zh, setZh] = useState("");
  const [en, setEn] = useState("");
  const [delta, setDelta] = useState("0");
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  return (
    <div className="space-y-3">
      <table className="w-full text-[13.5px]">
        <thead className="text-left text-[12.5px] text-ink-500">
          <tr>
            <th className="pb-2 font-medium">SKU</th>
            <th className="pb-2 font-medium">{optionName}</th>
            <th className="pb-2 font-medium">加价（¥）</th>
            <th className="pb-2 font-medium">可售库存</th>
            <th className="pb-2" />
          </tr>
        </thead>
        <tbody>
          {variants.map((v) => (
            <tr key={v.id} className="border-t border-clay-100">
              <td className="py-2 font-mono text-[12.5px]">{v.sku}</td>
              <td className="py-2">
                {v.optionValue}
                <span className="text-ink-500"> / {v.optionValueEn}</span>
                {!v.active && <span className="ml-1.5 chip bg-stone-200 text-stone-600">停用</span>}
              </td>
              <td className="py-2 tabular-nums">{(v.priceDeltaCny / 100).toFixed(2)}</td>
              <td className={`py-2 tabular-nums ${v.stock <= 8 ? "text-[#b5442f]" : ""}`}>{v.stock}</td>
              <td className="py-2 text-right">
                <button
                  type="button"
                  disabled={busy === v.id}
                  onClick={async () => {
                    setBusy(v.id);
                    setError(null);
                    const res = await deleteVariant(v.id, productId);
                    if (!res.ok) setError(res.error ?? "删除失败");
                    setBusy(null);
                    startTransition(() => router.refresh());
                  }}
                  className="text-ink-500 hover:text-[#b5442f]"
                  aria-label="删除"
                >
                  {busy === v.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex flex-wrap gap-2 border-t border-clay-100 pt-3">
        <input
          value={zh}
          onChange={(e) => setZh(e.target.value)}
          placeholder="规格值（中文）"
          className="input w-36 py-2 text-[13.5px]"
        />
        <input
          value={en}
          onChange={(e) => setEn(e.target.value)}
          placeholder="Option value (EN)"
          className="input w-40 py-2 text-[13.5px]"
        />
        <input
          value={delta}
          onChange={(e) => setDelta(e.target.value)}
          placeholder="加价 ¥"
          className="input w-24 py-2 text-[13.5px]"
        />
        <button
          type="button"
          disabled={!zh.trim() || !en.trim() || busy === "add"}
          onClick={async () => {
            setBusy("add");
            setError(null);
            await addVariant(productId, zh.trim(), en.trim(), Number(delta) || 0);
            setZh("");
            setEn("");
            setDelta("0");
            setBusy(null);
            startTransition(() => router.refresh());
          }}
          className="btn-secondary px-4 py-2 text-[13.5px]"
        >
          {busy === "add" ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
          添加 SKU
        </button>
      </div>

      {error && <p className="text-[13px] text-[#b5442f]">{error}</p>}
      <p className="text-[12px] text-ink-500">
        新增 SKU 后请到「库存管理」补齐各仓数量，否则前台会显示缺货。
      </p>
    </div>
  );
}
