"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Loader2 } from "lucide-react";

export type ShippingOption = {
  code: string;
  name: string;
  priceLabel: string;
  days: string;
  codSupported: boolean;
};

export type PaymentOption = {
  code: string;
  name: string;
  icon: string;
  hint: string | null;
  isCod: boolean;
};

export type CheckoutLabels = {
  contact: string; shippingAddress: string; shippingMethod: string; paymentMethod: string;
  summary: string; placeOrder: string; placing: string; name: string; email: string; phone: string;
  taxId: string; line1: string; line2: string; city: string; state: string; postal: string;
  note: string; subtotal: string; discount: string; shipping: string; tax: string; codFee: string;
  total: string; free: string; required: string; invalidEmail: string; invalidPhone: string;
  secure: string; error: string;
};

type Quote = {
  labels: { subtotal: string; discount: string; shipping: string | null; tax: string; codFee: string; total: string };
  totals: { discountMinor: number; codFeeMinor: number; taxMinor: number };
  codBlocked: boolean;
  codMaxLabel: string | null;
};

export function CheckoutForm({
  marketSlug,
  states,
  postalPattern,
  postalPlaceholder,
  phonePrefix,
  phonePlaceholder,
  requiresTaxId,
  shippingOptions,
  paymentOptions,
  initialQuote,
  taxName,
  taxInclusive,
  labels,
}: {
  marketSlug: string;
  states: string[];
  postalPattern: string;
  postalPlaceholder: string;
  phonePrefix: string;
  phonePlaceholder: string;
  requiresTaxId: boolean;
  shippingOptions: ShippingOption[];
  paymentOptions: PaymentOption[];
  initialQuote: Quote;
  taxName: string;
  taxInclusive: boolean;
  labels: CheckoutLabels;
}) {
  const router = useRouter();
  const [shippingCode, setShippingCode] = useState(shippingOptions[0]?.code ?? "");
  const [paymentCode, setPaymentCode] = useState(paymentOptions[0]?.code ?? "");
  const [quote, setQuote] = useState<Quote>(initialQuote);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const selectedShipping = shippingOptions.find((s) => s.code === shippingCode);
  const codAvailable = !!selectedShipping?.codSupported;

  // 配送方式不支持 COD 时自动切回线上支付
  useEffect(() => {
    if (!codAvailable && paymentOptions.find((p) => p.code === paymentCode)?.isCod) {
      const fallback = paymentOptions.find((p) => !p.isCod);
      if (fallback) setPaymentCode(fallback.code);
    }
  }, [codAvailable, paymentCode, paymentOptions]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/checkout/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ market: marketSlug, shippingMethodCode: shippingCode, paymentMethodCode: paymentCode }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      if (!cancelled && res) setQuote(res);
    })();
    return () => {
      cancelled = true;
    };
  }, [marketSlug, shippingCode, paymentCode]);

  const visiblePayments = useMemo(
    () => paymentOptions.filter((p) => !p.isCod || codAvailable),
    [paymentOptions, codAvailable],
  );

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    const form = new FormData(e.currentTarget);
    const values = Object.fromEntries(form.entries()) as Record<string, string>;

    const next: Record<string, string> = {};
    for (const key of ["name", "email", "phone", "line1", "city", "postal"]) {
      if (!values[key]?.trim()) next[key] = labels.required;
    }
    if (states.length > 0 && !values.state) next.state = labels.required;
    if (requiresTaxId && !values.taxId?.trim()) next.taxId = labels.required;
    if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email)) {
      next.email = labels.invalidEmail;
    }
    if (values.postal && !new RegExp(postalPattern).test(values.postal.trim())) {
      next.postal = labels.required;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) {
      document.querySelector<HTMLElement>(`[name="${Object.keys(next)[0]}"]`)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          market: marketSlug,
          shippingMethodCode: shippingCode,
          paymentMethodCode: paymentCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.error === "INVALID_PHONE") setErrors({ phone: labels.invalidPhone });
        else if (data.error === "INVALID_EMAIL") setErrors({ email: labels.invalidEmail });
        else setFormError(data.error === "OUT_OF_STOCK" ? `${labels.error} (${data.detail})` : labels.error);
        setSubmitting(false);
        return;
      }
      router.push(data.redirectUrl);
    } catch {
      setFormError(labels.error);
      setSubmitting(false);
    }
  }

  const field = (name: string) =>
    `input ${errors[name] ? "border-[#b5442f] focus:border-[#b5442f] focus:ring-[#b5442f]/15" : ""}`;
  const err = (name: string) =>
    errors[name] ? <p className="mt-1 text-[12.5px] text-[#b5442f]">{errors[name]}</p> : null;

  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-12">
      <div className="space-y-8">
        {/* --------------------------------------------------- 联系方式 */}
        <section>
          <h2 className="mb-3 font-display text-[20px]">{labels.contact}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="email">{labels.email}</label>
              <input id="email" name="email" type="email" autoComplete="email" className={field("email")} />
              {err("email")}
            </div>
            <div>
              <label className="label" htmlFor="name">{labels.name}</label>
              <input id="name" name="name" autoComplete="name" className={field("name")} />
              {err("name")}
            </div>
            <div>
              <label className="label" htmlFor="phone">{labels.phone}</label>
              <div className="flex">
                <span className="flex items-center rounded-l-xl border border-r-0 border-clay-200 bg-clay-100 px-3 text-[14px] text-ink-500">
                  {phonePrefix}
                </span>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder={phonePlaceholder}
                  className={`${field("phone")} rounded-l-none`}
                />
              </div>
              {err("phone")}
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------- 收货地址 */}
        <section>
          <h2 className="mb-3 font-display text-[20px]">{labels.shippingAddress}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="line1">{labels.line1}</label>
              <input id="line1" name="line1" autoComplete="address-line1" className={field("line1")} />
              {err("line1")}
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="line2">{labels.line2}</label>
              <input id="line2" name="line2" autoComplete="address-line2" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="city">{labels.city}</label>
              <input id="city" name="city" autoComplete="address-level2" className={field("city")} />
              {err("city")}
            </div>
            {states.length > 0 && (
              <div>
                <label className="label" htmlFor="state">{labels.state}</label>
                <select id="state" name="state" defaultValue="" className={field("state")}>
                  <option value="" disabled>—</option>
                  {states.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                {err("state")}
              </div>
            )}
            <div>
              <label className="label" htmlFor="postal">{labels.postal}</label>
              <input
                id="postal"
                name="postal"
                inputMode="numeric"
                autoComplete="postal-code"
                placeholder={postalPlaceholder}
                className={field("postal")}
              />
              {err("postal")}
            </div>
            {requiresTaxId && (
              <div>
                <label className="label" htmlFor="taxId">{labels.taxId}</label>
                <input id="taxId" name="taxId" inputMode="numeric" className={field("taxId")} />
                {err("taxId")}
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="label" htmlFor="note">{labels.note}</label>
              <input id="note" name="note" className="input" />
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------- 配送方式 */}
        <section>
          <h2 className="mb-3 font-display text-[20px]">{labels.shippingMethod}</h2>
          <div className="space-y-2">
            {shippingOptions.map((s) => (
              <label
                key={s.code}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3.5 transition ${
                  s.code === shippingCode ? "border-ink-900 bg-white" : "border-clay-200 bg-white hover:border-clay-300"
                }`}
              >
                <input
                  type="radio"
                  name="shippingChoice"
                  checked={s.code === shippingCode}
                  onChange={() => setShippingCode(s.code)}
                  className="h-4 w-4 accent-ink-900"
                />
                <span className="flex-1">
                  <span className="block text-[14.5px] font-medium">{s.name}</span>
                  <span className="text-[13px] text-ink-500">{s.days}</span>
                </span>
                <span className="text-[14.5px] font-medium">{s.priceLabel}</span>
              </label>
            ))}
          </div>
        </section>

        {/* ----------------------------------------------------- 支付方式 */}
        <section>
          <h2 className="mb-3 font-display text-[20px]">{labels.paymentMethod}</h2>
          <div className="space-y-2">
            {visiblePayments.map((p) => (
              <label
                key={p.code}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3.5 transition ${
                  p.code === paymentCode ? "border-ink-900 bg-white" : "border-clay-200 bg-white hover:border-clay-300"
                }`}
              >
                <input
                  type="radio"
                  name="paymentChoice"
                  checked={p.code === paymentCode}
                  onChange={() => setPaymentCode(p.code)}
                  className="mt-0.5 h-4 w-4 accent-ink-900"
                />
                <span className="flex-1">
                  <span className="flex items-center gap-2 text-[14.5px] font-medium">
                    <span aria-hidden>{p.icon}</span>
                    {p.name}
                  </span>
                  {p.hint && <span className="mt-0.5 block text-[13px] text-ink-500">{p.hint}</span>}
                </span>
              </label>
            ))}
          </div>
          {quote.codBlocked && (
            <p className="mt-2 text-[13px] text-[#b5442f]">
              COD limit {quote.codMaxLabel}
            </p>
          )}
        </section>
      </div>

      {/* --------------------------------------------------------- 摘要 */}
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="card space-y-3 p-5">
          <h2 className="font-display text-[19px]">{labels.summary}</h2>

          <dl className="space-y-2 text-[14px]">
            <div className="flex justify-between">
              <dt className="text-ink-500">{labels.subtotal}</dt>
              <dd>{quote.labels.subtotal}</dd>
            </div>
            {quote.totals.discountMinor > 0 && (
              <div className="flex justify-between text-moss-700">
                <dt>{labels.discount}</dt>
                <dd>−{quote.labels.discount}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-ink-500">{labels.shipping}</dt>
              <dd>{quote.labels.shipping ?? <span className="text-moss-700">{labels.free}</span>}</dd>
            </div>
            {quote.totals.codFeeMinor > 0 && (
              <div className="flex justify-between">
                <dt className="text-ink-500">{labels.codFee}</dt>
                <dd>{quote.labels.codFee}</dd>
              </div>
            )}
            {!taxInclusive && (
              <div className="flex justify-between">
                <dt className="text-ink-500">{taxName}</dt>
                <dd>{quote.labels.tax}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-clay-200 pt-3 text-[19px] font-semibold">
              <dt>{labels.total}</dt>
              <dd>{quote.labels.total}</dd>
            </div>
            {taxInclusive && quote.totals.taxMinor > 0 && (
              <p className="text-[12px] text-ink-500">
                {taxName} {quote.labels.tax}
              </p>
            )}
          </dl>

          {formError && (
            <p className="rounded-lg bg-[#fdeceb] px-3 py-2 text-[13px] text-[#b5442f]">{formError}</p>
          )}

          <button type="submit" disabled={submitting || quote.codBlocked} className="btn-primary w-full">
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" /> {labels.placing}
              </>
            ) : (
              labels.placeOrder
            )}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[12.5px] text-ink-500">
            <Lock size={12} /> {labels.secure}
          </p>
        </div>
      </aside>
    </form>
  );
}
