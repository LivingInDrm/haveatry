import { productArtSvg } from "@/lib/product-art";

/**
 * 商品占位图生成：/api/img?k=storage&s=HT-ST-1001-1&c=c9a97e
 * 纯 SVG，无外部依赖，带长缓存。接入自有图床后不再走这里。
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const svg = productArtSvg({
    kind: searchParams.get("k") ?? undefined,
    seed: searchParams.get("s") ?? "1",
    color: searchParams.get("c") ?? undefined,
    size: Number(searchParams.get("w") ?? 800) || 800,
  });

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
