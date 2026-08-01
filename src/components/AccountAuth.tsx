"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function AccountAuth({
  marketSlug,
  labels,
}: {
  marketSlug: string;
  labels: {
    login: string;
    register: string;
    name: string;
    email: string;
    password: string;
    error: string;
    taken: string;
    invalid: string;
  };
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const values = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;

    const res = await fetch("/api/account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...values, action: mode, market: marketSlug }),
    })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .catch(() => ({ ok: false, d: { error: "ERROR" } }));

    if (!res.ok) {
      setError(
        res.d.error === "EMAIL_TAKEN"
          ? labels.taken
          : res.d.error === "INVALID_CREDENTIALS"
            ? labels.invalid
            : labels.error,
      );
      setBusy(false);
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="mx-auto max-w-sm">
      <div className="mb-5 flex rounded-full bg-clay-100 p-1 text-[14px]">
        {(["login", "register"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              setError(null);
            }}
            className={`flex-1 rounded-full py-2 transition ${
              mode === m ? "bg-white font-medium shadow-sm" : "text-ink-500"
            }`}
          >
            {m === "login" ? labels.login : labels.register}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-3">
        {mode === "register" && (
          <div>
            <label className="label" htmlFor="name">{labels.name}</label>
            <input id="name" name="name" required className="input" />
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">{labels.email}</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="input" />
        </div>
        <div>
          <label className="label" htmlFor="password">{labels.password}</label>
          <input
            id="password"
            name="password"
            type="password"
            minLength={6}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            required
            className="input"
          />
        </div>

        {error && <p className="text-[13px] text-[#b5442f]">{error}</p>}

        <button type="submit" disabled={busy} className="btn-primary w-full">
          {mode === "login" ? labels.login : labels.register}
        </button>
      </form>
    </div>
  );
}
