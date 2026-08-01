"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Truck, CheckCircle2, XCircle, Undo2, MessageSquarePlus } from "lucide-react";
import {
  actionAddNote, actionCancel, actionDeliver, actionMarkPaid, actionRefund, actionShipOrder,
} from "@/app/admin/orders/actions";

export function OrderActions({
  orderId,
  status,
  paymentStatus,
  carriers,
  refundableMinor,
  currencySymbol,
  decimals,
}: {
  orderId: string;
  status: string;
  paymentStatus: string;
  carriers: { code: string; name: string }[];
  refundableMinor: number;
  currencySymbol: string;
  decimals: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [carrier, setCarrier] = useState(carriers[0]?.code ?? "jt");
  const [note, setNote] = useState("");
  const [refundInput, setRefundInput] = useState(
    (refundableMinor / 10 ** decimals).toFixed(decimals),
  );
  const [message, setMessage] = useState<string | null>(null);

  const run = async (key: string, fn: () => Promise<{ ok: boolean; error?: string; trackingNo?: string }>) => {
    setBusy(key);
    setMessage(null);
    const res = await fn().catch((e) => ({ ok: false, error: (e as Error).message }));
    setBusy(null);
    if (!res.ok) setMessage(`操作失败：${res.error ?? "未知错误"}`);
    else if ("trackingNo" in res && res.trackingNo) setMessage(`已发货，运单号 ${res.trackingNo}`);
    else setMessage("操作成功");
    startTransition(() => router.refresh());
  };

  const canShip = status === "paid" || status === "fulfilled";
  const canDeliver = status === "shipped";
  const canCancel = status === "pending" || status === "paid";
  const canRefund = paymentStatus === "paid" && refundableMinor > 0;

  return (
    <div className="card space-y-4 p-5">
      <h2 className="text-[15px] font-medium">订单操作</h2>

      {paymentStatus !== "paid" && (
        <button
          type="button"
          disabled={!!busy}
          onClick={() => run("paid", () => actionMarkPaid(orderId))}
          className="btn-secondary w-full py-2.5 text-[14px]"
        >
          {busy === "paid" ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
          标记已收款
        </button>
      )}

      {canShip && (
        <div className="space-y-2">
          <label className="label" htmlFor="carrier">承运商</label>
          <div className="flex gap-2">
            <select
              id="carrier"
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
              className="input py-2.5 text-[14px]"
            >
              {carriers.map((c) => (
                <option key={c.code} value={c.code}>{c.name}</option>
              ))}
            </select>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => run("ship", () => actionShipOrder(orderId, carrier))}
              className="btn-primary shrink-0 px-4 py-2.5 text-[14px]"
            >
              {busy === "ship" ? <Loader2 size={15} className="animate-spin" /> : <Truck size={15} />}
              发货
            </button>
          </div>
        </div>
      )}

      {canDeliver && (
        <button
          type="button"
          disabled={!!busy}
          onClick={() => run("deliver", () => actionDeliver(orderId))}
          className="btn-secondary w-full py-2.5 text-[14px]"
        >
          {busy === "deliver" ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
          标记已签收
        </button>
      )}

      {canRefund && (
        <div className="space-y-2 border-t border-clay-200 pt-4">
          <label className="label" htmlFor="refund">退款金额（{currencySymbol}）</label>
          <div className="flex gap-2">
            <input
              id="refund"
              value={refundInput}
              onChange={(e) => setRefundInput(e.target.value)}
              inputMode="decimal"
              className="input py-2.5 text-[14px]"
            />
            <button
              type="button"
              disabled={!!busy}
              onClick={() =>
                run("refund", () =>
                  actionRefund(orderId, Math.round(Number(refundInput || 0) * 10 ** decimals)),
                )
              }
              className="btn-secondary shrink-0 px-4 py-2.5 text-[14px]"
            >
              {busy === "refund" ? <Loader2 size={15} className="animate-spin" /> : <Undo2 size={15} />}
              退款
            </button>
          </div>
        </div>
      )}

      {canCancel && (
        <button
          type="button"
          disabled={!!busy}
          onClick={() => {
            const reason = window.prompt("取消原因（会记录在订单日志中）") ?? "";
            if (reason !== null) run("cancel", () => actionCancel(orderId, reason));
          }}
          className="btn w-full border border-clay-200 py-2.5 text-[14px] text-[#b5442f] hover:border-[#b5442f]"
        >
          {busy === "cancel" ? <Loader2 size={15} className="animate-spin" /> : <XCircle size={15} />}
          取消订单
        </button>
      )}

      <div className="space-y-2 border-t border-clay-200 pt-4">
        <label className="label" htmlFor="note">内部备注</label>
        <textarea
          id="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          className="input text-[14px]"
          placeholder="例如：客户要求周末派送"
        />
        <button
          type="button"
          disabled={!!busy || !note.trim()}
          onClick={() =>
            run("note", async () => {
              const r = await actionAddNote(orderId, note);
              setNote("");
              return r;
            })
          }
          className="btn-secondary w-full py-2 text-[13.5px]"
        >
          <MessageSquarePlus size={15} />
          添加备注
        </button>
      </div>

      {(message || pending) && (
        <p className="text-[13px] text-ink-500">{pending ? "刷新中…" : message}</p>
      )}
    </div>
  );
}
