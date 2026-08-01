"use client";

import { useState } from "react";

export function NewsletterForm({
  placeholder,
  cta,
  done,
  regionCode,
  locale,
}: {
  placeholder: string;
  cta: string;
  done: string;
  regionCode: string;
  locale: string;
}) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    setState("loading");
    await fetch("/api/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, regionCode, locale }),
    }).catch(() => {});
    setState("done");
  }

  if (state === "done") {
    return <p className="text-[14px] text-moss-400">{done}</p>;
  }

  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-[14px] text-white outline-none placeholder:text-white/50 focus:border-white/50"
      />
      <button
        type="submit"
        disabled={state === "loading"}
        className="shrink-0 rounded-full bg-white px-5 py-2.5 text-[14px] font-medium text-ink-900 transition hover:bg-clay-100 disabled:opacity-60"
      >
        {cta}
      </button>
    </form>
  );
}
