/** 商品图地址：优先用商家自己的图床，没有则由 /api/img 本地生成。客户端组件也可安全引用。 */
export function imageUrl(opts: {
  url?: string | null;
  kind: string;
  seed: string;
  color: string;
  size?: number;
}): string {
  if (opts.url) return opts.url;
  const params = new URLSearchParams({
    k: opts.kind,
    s: opts.seed,
    c: opts.color.replace("#", ""),
  });
  if (opts.size) params.set("w", String(opts.size));
  return `/api/img?${params.toString()}`;
}
