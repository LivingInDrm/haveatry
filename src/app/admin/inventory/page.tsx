import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAdminPage } from "@/lib/admin";
import { InventoryTable, type InventoryRow } from "@/components/admin/InventoryTable";

export const dynamic = "force-dynamic";

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; low?: string }>;
}) {
  await requireAdminPage();
  const sp = await searchParams;

  const inventory = await prisma.inventory.findMany({
    where: sp.q?.trim()
      ? {
          variant: {
            OR: [
              { sku: { contains: sp.q.trim() } },
              { product: { nameZh: { contains: sp.q.trim() } } },
            ],
          },
        }
      : undefined,
    include: {
      variant: { include: { product: { select: { nameZh: true } } } },
      warehouse: true,
      region: true,
    },
    orderBy: [{ warehouseId: "asc" }],
    take: 400,
  });

  let rows: InventoryRow[] = inventory.map((i) => ({
    id: i.id,
    product: i.variant.product.nameZh,
    sku: i.variant.sku,
    variant: i.variant.optionValue,
    warehouse: i.warehouse.nameZh,
    region: i.region?.nameZh ?? "全区域共享",
    quantity: i.quantity,
    reserved: i.reserved,
    lowStockAt: i.lowStockAt,
  }));

  if (sp.low === "1") rows = rows.filter((r) => r.quantity - r.reserved <= r.lowStockAt);
  rows.sort((a, b) => a.quantity - a.reserved - (b.quantity - b.reserved));

  const lowCount = inventory.filter((i) => i.quantity - i.reserved <= i.lowStockAt).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] tracking-tight">库存管理</h1>
          <p className="mt-0.5 text-[13px] text-ink-500">
            {rows.length} 条记录 · 低库存 {lowCount} 条 · 直接改数字后回车即保存
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={sp.low === "1" ? "/admin/inventory" : "/admin/inventory?low=1"}
            className={`chip border px-3.5 py-2 text-[13px] ${sp.low === "1" ? "border-ink-900 bg-ink-900 text-white" : "border-clay-200 bg-white"}`}
          >
            只看低库存
          </Link>
          <form method="get" className="flex gap-2">
            <input
              name="q"
              defaultValue={sp.q ?? ""}
              placeholder="商品名或 SKU"
              className="input w-52 py-2 text-[13.5px]"
            />
            <button type="submit" className="btn-secondary px-4 py-2 text-[13.5px]">搜索</button>
          </form>
        </div>
      </div>

      <div className="card overflow-hidden">
        <InventoryTable rows={rows} />
      </div>
    </div>
  );
}
