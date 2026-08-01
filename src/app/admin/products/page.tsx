import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdminPage, cny } from "@/lib/admin";
import { imageUrl } from "@/lib/image";
import { formatMinor } from "@/lib/money";
import { resolvePrice, toMoneyFormat } from "@/lib/catalog";
import { REGION_META } from "@/lib/markets";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; cat?: string }>;
}) {
  await requireAdminPage();
  const sp = await searchParams;

  const [categories, regions] = await Promise.all([
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.region.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  const products = await prisma.product.findMany({
    where: {
      ...(sp.cat ? { category: { slug: sp.cat } } : {}),
      ...(sp.q?.trim()
        ? {
            OR: [
              { nameZh: { contains: sp.q.trim() } },
              { sku: { contains: sp.q.trim() } },
              { translations: { some: { name: { contains: sp.q.trim() } } } },
            ],
          }
        : {}),
    },
    orderBy: [{ active: "desc" }, { sortOrder: "asc" }],
    include: {
      category: true,
      prices: true,
      images: { take: 1, orderBy: { sortOrder: "asc" } },
      variants: { include: { inventory: true } },
      _count: { select: { variants: true } },
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] tracking-tight">商品管理</h1>
          <p className="mt-0.5 text-[13px] text-ink-500">共 {products.length} 个商品</p>
        </div>
        <div className="flex gap-2">
          <form method="get" className="flex gap-2">
            {sp.cat && <input type="hidden" name="cat" value={sp.cat} />}
            <input
              name="q"
              defaultValue={sp.q ?? ""}
              placeholder="名称或货号"
              className="input w-52 py-2 text-[13.5px]"
            />
            <button type="submit" className="btn-secondary px-4 py-2 text-[13.5px]">搜索</button>
          </form>
          <Link href="/admin/products/new" className="btn-primary px-4 py-2 text-[13.5px]">
            <Plus size={15} /> 新建商品
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Link
          href="/admin/products"
          className={`chip border px-3 py-1.5 text-[12.5px] ${!sp.cat ? "border-ink-900 bg-ink-900 text-white" : "border-clay-200 bg-white"}`}
        >
          全部
        </Link>
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/admin/products?cat=${c.slug}`}
            className={`chip border px-3 py-1.5 text-[12.5px] ${sp.cat === c.slug ? "border-ink-900 bg-ink-900 text-white" : "border-clay-200 bg-white"}`}
          >
            {c.icon} {c.nameZh}
          </Link>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-[13.5px]">
            <thead className="bg-clay-100 text-left text-[12.5px] text-ink-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">商品</th>
                <th className="px-3 py-2.5 font-medium">分类</th>
                <th className="px-3 py-2.5 font-medium">基准价 / 成本</th>
                {regions.map((r) => (
                  <th key={r.id} className="px-3 py-2.5 font-medium">
                    {REGION_META[r.code as keyof typeof REGION_META]?.flag} {r.currency}
                  </th>
                ))}
                <th className="px-3 py-2.5 font-medium">库存</th>
                <th className="px-4 py-2.5 font-medium">状态</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const stock = p.variants.reduce(
                  (s, v) => s + v.inventory.reduce((x, i) => x + Math.max(0, i.quantity - i.reserved), 0),
                  0,
                );
                const margin = p.basePriceCny > 0
                  ? Math.round(((p.basePriceCny - p.costCny) / p.basePriceCny) * 100)
                  : 0;
                return (
                  <tr key={p.id} className="border-t border-clay-100 hover:bg-clay-50">
                    <td className="px-4 py-2.5">
                      <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imageUrl({
                            url: p.images[0]?.url,
                            kind: p.category.slug,
                            seed: p.images[0]?.seed ?? "1",
                            color: p.colorHex,
                            size: 100,
                          })}
                          alt=""
                          width={40}
                          height={40}
                          className="h-10 w-10 rounded-lg bg-clay-100 object-cover"
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-medium hover:underline">{p.nameZh}</span>
                          <span className="block text-[12px] text-ink-500">
                            {p.sku} · {p._count.variants} SKU
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-ink-500">{p.category.nameZh}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">
                      {cny(p.basePriceCny)}
                      <span className="text-ink-500"> / {cny(p.costCny)}</span>
                      <span className={`ml-1.5 text-[11.5px] ${margin >= 55 ? "text-moss-700" : "text-amber-700"}`}>
                        {margin}%
                      </span>
                    </td>
                    {regions.map((r) => {
                      const rv = { ...r, money: toMoneyFormat(r) };
                      const price = resolvePrice(p, rv);
                      const manual = p.prices.some((x) => x.regionId === r.id);
                      return (
                        <td key={r.id} className="whitespace-nowrap px-3 py-2.5 tabular-nums">
                          {formatMinor(price.amountMinor, rv.money)}
                          {manual && <span className="ml-1 text-[11px] text-moss-600">手动</span>}
                        </td>
                      );
                    })}
                    <td className={`px-3 py-2.5 tabular-nums ${stock < 30 ? "text-[#b5442f]" : ""}`}>{stock}</td>
                    <td className="px-4 py-2.5">
                      <span className={`chip ${p.active ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-600"}`}>
                        {p.active ? "在售" : "下架"}
                      </span>
                      {p.featured && <span className="ml-1 chip bg-clay-200 text-ink-700">精选</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
