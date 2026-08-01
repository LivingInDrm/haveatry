"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Search, ShoppingBag, User, X, ChevronDown, Check } from "lucide-react";

export type NavCategory = { slug: string; name: string; icon: string };
export type MarketOption = { slug: string; label: string; flag: string; country: string; current: boolean };

export function HeaderClient({
  marketSlug,
  brand,
  categories,
  markets,
  cartCount,
  announcement,
  labels,
}: {
  marketSlug: string;
  brand: string;
  categories: NavCategory[];
  markets: MarketOption[];
  cartCount: number;
  announcement: string;
  labels: {
    shop: string;
    all: string;
    bestsellers: string;
    track: string;
    help: string;
    account: string;
    cart: string;
    search: string;
    searchPlaceholder: string;
    shipTo: string;
    menu: string;
    close: string;
  };
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [marketOpen, setMarketOpen] = useState(false);
  const [q, setQ] = useState("");
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    setMenuOpen(false);
    setMarketOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const href = (p: string) => `/${marketSlug}${p}`;
  const current = markets.find((m) => m.current);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    router.push(`${href("/search")}?q=${encodeURIComponent(q.trim())}`);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-clay-200/70 bg-clay-50/95 backdrop-blur">
      <div className="bg-ink-900 text-white">
        <div className="container-x flex h-9 items-center justify-between text-[12px]">
          <p className="truncate">{announcement}</p>
          <div className="relative hidden shrink-0 sm:block">
            <button
              type="button"
              onClick={() => setMarketOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded px-2 py-1 transition hover:bg-white/10"
              aria-haspopup="listbox"
              aria-expanded={marketOpen}
            >
              <span>{current?.flag}</span>
              <span className="opacity-80">{labels.shipTo}</span>
              <span className="font-medium">{current?.country}</span>
              <span className="opacity-60">· {current?.label}</span>
              <ChevronDown size={13} />
            </button>
            {marketOpen && (
              <div
                className="absolute right-0 top-full z-50 mt-1 w-60 overflow-hidden rounded-xl bg-white py-1 text-ink-900 shadow-lift"
                role="listbox"
              >
                {markets.map((m) => (
                  <Link
                    key={m.slug}
                    href={`/${m.slug}`}
                    className="flex items-center gap-2 px-3 py-2 text-[13px] hover:bg-clay-100"
                    role="option"
                    aria-selected={m.current}
                  >
                    <span>{m.flag}</span>
                    <span className="flex-1">
                      {m.country} <span className="text-ink-500">· {m.label}</span>
                    </span>
                    {m.current && <Check size={14} className="text-moss-600" />}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="container-x flex h-16 items-center gap-3">
        <button
          type="button"
          className="-ml-2 rounded-lg p-2 lg:hidden"
          onClick={() => setMenuOpen(true)}
          aria-label={labels.menu}
        >
          <Menu size={20} />
        </button>

        <Link href={href("")} className="mr-2 shrink-0 font-display text-[22px] font-semibold tracking-tight">
          {brand}
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          <Link href={href("/c/all")} className="btn-ghost text-[14px]">
            {labels.all}
          </Link>
          {categories.slice(0, 5).map((c) => (
            <Link key={c.slug} href={href(`/c/${c.slug}`)} className="btn-ghost text-[14px]">
              {c.name}
            </Link>
          ))}
        </nav>

        <form onSubmit={submitSearch} className="ml-auto hidden max-w-sm flex-1 items-center md:flex">
          <div className="relative w-full">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={labels.searchPlaceholder}
              aria-label={labels.search}
              className="w-full rounded-full border border-clay-200 bg-white py-2 pl-9 pr-3 text-[13.5px] outline-none transition focus:border-ink-900"
            />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-0.5 md:ml-2">
          <button
            type="button"
            className="rounded-lg p-2 md:hidden"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label={labels.search}
          >
            <Search size={19} />
          </button>
          <Link href={href("/account")} className="hidden rounded-lg p-2 hover:bg-clay-100 sm:block" aria-label={labels.account}>
            <User size={19} />
          </Link>
          <Link href={href("/cart")} className="relative rounded-lg p-2 hover:bg-clay-100" aria-label={labels.cart}>
            <ShoppingBag size={19} />
            {cartCount > 0 && (
              <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink-900 px-1 text-[10px] font-semibold text-white">
                {cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {searchOpen && (
        <form onSubmit={submitSearch} className="container-x pb-3 md:hidden">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={labels.searchPlaceholder}
              className="input pl-9"
            />
          </div>
        </form>
      )}

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink-900/40" onClick={() => setMenuOpen(false)} />
          <div className="absolute left-0 top-0 h-full w-[82%] max-w-xs animate-slide-in overflow-y-auto bg-clay-50 p-5">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-display text-lg font-semibold">{brand}</span>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label={labels.close}>
                <X size={20} />
              </button>
            </div>

            <Link href={href("/c/all")} className="block rounded-lg px-3 py-2.5 text-[15px] font-medium hover:bg-clay-100">
              {labels.all}
            </Link>
            {categories.map((c) => (
              <Link
                key={c.slug}
                href={href(`/c/${c.slug}`)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[15px] hover:bg-clay-100"
              >
                <span>{c.icon}</span>
                {c.name}
              </Link>
            ))}

            <hr className="my-4 border-clay-200" />
            <Link href={href("/track")} className="block rounded-lg px-3 py-2.5 text-[15px] hover:bg-clay-100">
              {labels.track}
            </Link>
            <Link href={href("/pages/faq")} className="block rounded-lg px-3 py-2.5 text-[15px] hover:bg-clay-100">
              {labels.help}
            </Link>
            <Link href={href("/account")} className="block rounded-lg px-3 py-2.5 text-[15px] hover:bg-clay-100">
              {labels.account}
            </Link>

            <hr className="my-4 border-clay-200" />
            <p className="px-3 pb-1 text-[12px] uppercase tracking-wide text-ink-500">{labels.shipTo}</p>
            {markets.map((m) => (
              <Link
                key={m.slug}
                href={`/${m.slug}`}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-[14px] hover:bg-clay-100"
              >
                <span>{m.flag}</span>
                <span className="flex-1">
                  {m.country} <span className="text-ink-500">· {m.label}</span>
                </span>
                {m.current && <Check size={14} className="text-moss-600" />}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
