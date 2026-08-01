import Link from "next/link";
import { Stars } from "@/components/Stars";
import { imageUrl } from "@/lib/image";
import type { ProductCard as Card } from "@/lib/catalog";
import type { Translator } from "@/lib/i18n";

export function ProductCard({
  product,
  fmt,
  href,
  t,
  priority = false,
}: {
  product: Card;
  fmt: (n: number) => string;
  href: (p: string) => string;
  t: Translator;
  priority?: boolean;
}) {
  const discount =
    product.compareAtMinor > product.amountMinor
      ? Math.round(((product.compareAtMinor - product.amountMinor) / product.compareAtMinor) * 100)
      : 0;

  return (
    <Link
      href={href(`/p/${product.slug}`)}
      className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-card transition-shadow duration-300 hover:shadow-lift"
    >
      <div className="relative aspect-square overflow-hidden bg-clay-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl({
            url: product.imageUrl,
            kind: product.categorySlug,
            seed: product.imageSeed,
            color: product.colorHex,
            size: 600,
          })}
          alt={product.name}
          width={600}
          height={600}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
        {discount > 0 && (
          <span className="chip absolute left-3 top-3 bg-[#b5442f] text-white">
            {t("product.save", { pct: discount })}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <h3 className="line-clamp-2 text-[15px] font-medium leading-snug text-ink-900">
          {product.name}
        </h3>
        {product.tagline && (
          <p className="line-clamp-1 text-[13px] text-ink-500">{product.tagline}</p>
        )}

        <div className="mt-auto flex items-baseline gap-2 pt-2">
          <span className="text-[17px] font-semibold text-ink-900">{fmt(product.amountMinor)}</span>
          {product.compareAtMinor > product.amountMinor && (
            <span className="text-[13px] text-ink-500 line-through">
              {fmt(product.compareAtMinor)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-[12px] text-ink-500">
          {product.ratingCount > 0 ? (
            <>
              <Stars rating={product.rating} size={12} />
              <span>({product.ratingCount})</span>
            </>
          ) : (
            <span className="text-clay-400">—</span>
          )}
          {product.soldCount > 0 && (
            <span className="ml-auto">{t("product.sold", { n: product.soldCount })}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
