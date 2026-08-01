"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";

export function SortSelect({
  label,
  options,
  value,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();

  return (
    <label className="flex items-center gap-2 text-[13.5px] text-ink-500">
      <span className="hidden sm:inline">{label}</span>
      <select
        value={value}
        onChange={(e) => {
          const params = new URLSearchParams(search.toString());
          params.set("sort", e.target.value);
          params.delete("page");
          router.push(`${pathname}?${params.toString()}`);
        }}
        className="rounded-full border border-clay-200 bg-white px-3 py-1.5 text-[13.5px] text-ink-900 outline-none focus:border-ink-900"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
