import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Save } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdminPage } from "@/lib/admin";
import { saveProduct } from "@/app/admin/products/actions";
import { LocaleFields, type LocaleValue } from "@/components/admin/LocaleFields";
import { VariantManager, type VariantRow } from "@/components/admin/VariantManager";
import { imageUrl } from "@/lib/image";
import { resolvePrice, toMoneyFormat } from "@/lib/catalog";
import { LOCALES, REGION_META, primaryMarket, type RegionCode } from "@/lib/markets";

export const dynamic = "force-dynamic";

const LOCALE_LABEL: Record<string, string> = {
  en: "English",
  zh: "中文",
  th: "ไทย",
  id: "Bahasa Indonesia",
  ms: "Bahasa Melayu",
};

export default async function AdminProductEdit({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;
  const { saved } = await searchParams;
  const isNew = id === "new";

  const [categories, regions] = await Promise.all([
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.region.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  const product = isNew
    ? null
    : await prisma.product.findUnique({
        where: { id },
        include: {
          translations: true,
          prices: true,
          images: { orderBy: { sortOrder: "asc" } },
          variants: { include: { inventory: true }, orderBy: { sortOrder: "asc" } },
          category: true,
        },
      });
  if (!isNew && !product) notFound();

  const localeValues: LocaleValue[] = LOCALES.map((locale) => {
    const tr = product?.translations.find((t) => t.locale === locale);
    return {
      locale,
      label: LOCALE_LABEL[locale] ?? locale,
      name: tr?.name ?? "",
      tagline: tr?.tagline ?? "",
      description: tr?.description ?? "",
      highlights: tr?.highlights ?? "",
      specs: tr?.specs ?? "",
    };
  });

  const variantRows: VariantRow[] =
    product?.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      optionValue: v.optionValue,
      optionValueEn: v.optionValueEn,
      priceDeltaCny: v.priceDeltaCny,
      stock: v.inventory.reduce((s, i) => s + Math.max(0, i.quantity - i.reserved), 0),
      active: v.active,
    })) ?? [];

  const marketSlug = primaryMarket((regions[0]?.code ?? "SG") as RegionCode).slug;

  return (
    <form action={saveProduct} className="space-y-5">
      <input type="hidden" name="id" value={product?.id ?? ""} />

      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/products" className="btn-ghost -ml-2 text-[13.5px]">
          <ArrowLeft size={15} /> 返回
        </Link>
        <h1 className="font-display text-[24px] tracking-tight">
          {isNew ? "新建商品" : product!.nameZh}
        </h1>
        {saved && <span className="chip bg-emerald-100 text-emerald-800">已保存</span>}
        <div className="ml-auto flex gap-2">
          {product && (
            <Link
              href={`/${marketSlug}/p/${product.slug}`}
              target="_blank"
              className="btn-ghost text-[13px]"
            >
              前台预览 <ExternalLink size={13} />
            </Link>
          )}
          <button type="submit" className="btn-primary px-5 py-2 text-[13.5px]">
            <Save size={15} /> 保存
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          {/* 基础信息 */}
          <section className="card space-y-3 p-5">
            <h2 className="text-[15px] font-medium">基础信息</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">中文名（后台用）</label>
                <input name="nameZh" defaultValue={product?.nameZh ?? ""} required className="input py-2.5 text-[14px]" />
              </div>
              <div>
                <label className="label">分类</label>
                <select
                  name="categoryId"
                  defaultValue={product?.categoryId ?? categories[0]?.id}
                  className="input py-2.5 text-[14px]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.icon} {c.nameZh}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">货号 SKU</label>
                <input name="sku" defaultValue={product?.sku ?? ""} required className="input py-2.5 font-mono text-[13.5px]" />
              </div>
              <div>
                <label className="label">URL slug</label>
                <input name="slug" defaultValue={product?.slug ?? ""} required className="input py-2.5 font-mono text-[13.5px]" />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="label">基准售价（¥）</label>
                <input
                  name="basePrice"
                  defaultValue={((product?.basePriceCny ?? 0) / 100).toFixed(2)}
                  inputMode="decimal"
                  className="input py-2.5 text-[14px]"
                />
              </div>
              <div>
                <label className="label">采购成本（¥）</label>
                <input
                  name="cost"
                  defaultValue={((product?.costCny ?? 0) / 100).toFixed(2)}
                  inputMode="decimal"
                  className="input py-2.5 text-[14px]"
                />
              </div>
              <div>
                <label className="label">划线价（¥，0 不显示）</label>
                <input
                  name="compareAt"
                  defaultValue={((product?.compareAtCny ?? 0) / 100).toFixed(2)}
                  inputMode="decimal"
                  className="input py-2.5 text-[14px]"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="label">重量（g）</label>
                <input name="weightG" defaultValue={product?.weightG ?? 500} inputMode="numeric" className="input py-2.5 text-[14px]" />
              </div>
              <div>
                <label className="label">长（cm）</label>
                <input name="lengthCm" defaultValue={product?.lengthCm ?? 20} inputMode="numeric" className="input py-2.5 text-[14px]" />
              </div>
              <div>
                <label className="label">宽（cm）</label>
                <input name="widthCm" defaultValue={product?.widthCm ?? 20} inputMode="numeric" className="input py-2.5 text-[14px]" />
              </div>
              <div>
                <label className="label">高（cm）</label>
                <input name="heightCm" defaultValue={product?.heightCm ?? 10} inputMode="numeric" className="input py-2.5 text-[14px]" />
              </div>
            </div>
          </section>

          {/* 多语言文案 */}
          <section className="card p-5">
            <h2 className="mb-3 text-[15px] font-medium">多语言文案</h2>
            <LocaleFields values={localeValues} />
          </section>

          {/* SKU 管理 */}
          {product && (
            <section className="card p-5">
              <h2 className="mb-3 text-[15px] font-medium">SKU / 规格</h2>
              <VariantManager
                productId={product.id}
                optionName={product.variants[0]?.optionName ?? "规格"}
                variants={variantRows}
              />
            </section>
          )}
        </div>

        <div className="space-y-4">
          {/* 状态 */}
          <section className="card space-y-3 p-5">
            <h2 className="text-[15px] font-medium">上架状态</h2>
            <label className="flex items-center gap-2.5 text-[14px]">
              <input type="checkbox" name="active" defaultChecked={product?.active ?? true} className="h-4 w-4 accent-ink-900" />
              在售（前台可见）
            </label>
            <label className="flex items-center gap-2.5 text-[14px]">
              <input type="checkbox" name="featured" defaultChecked={product?.featured ?? false} className="h-4 w-4 accent-ink-900" />
              首页精选推荐
            </label>
            <div>
              <label className="label">主题色（用于自动生成商品图）</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  name="colorHex"
                  defaultValue={product?.colorHex ?? "#c8b6a6"}
                  className="h-10 w-14 rounded-lg border border-clay-200"
                />
                {product && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageUrl({
                      url: product.images[0]?.url,
                      kind: product.category.slug,
                      seed: product.images[0]?.seed ?? "1",
                      color: product.colorHex,
                      size: 120,
                    })}
                    alt=""
                    width={40}
                    height={40}
                    className="h-10 w-10 rounded-lg object-cover"
                  />
                )}
              </div>
              <p className="mt-1 text-[12px] text-ink-500">
                接入自有图床后，把 ProductImage.url 填上即可覆盖自动生成图。
              </p>
            </div>
          </section>

          {/* 分市场定价 */}
          <section className="card space-y-3 p-5">
            <h2 className="text-[15px] font-medium">分市场定价</h2>
            <p className="text-[12.5px] text-ink-500">
              留空 = 按汇率自动换算并做心理定价取整；填写 = 覆盖为手动定价。
            </p>
            {regions.map((r) => {
              const override = product?.prices.find((p) => p.regionId === r.id);
              const auto = product
                ? resolvePrice({ ...product, prices: [] }, { ...r, money: toMoneyFormat(r) })
                : null;
              return (
                <div key={r.id} className="grid grid-cols-[auto_1fr_1fr] items-end gap-2">
                  <span className="pb-2.5 text-[13px]">
                    {REGION_META[r.code as keyof typeof REGION_META]?.flag} {r.currency}
                  </span>
                  <div>
                    <label className="label text-[11.5px]">售价</label>
                    <input
                      name={`price_${r.code}`}
                      defaultValue={override ? (override.amountMinor / 10 ** r.decimals).toFixed(r.decimals) : ""}
                      placeholder={
                        auto ? (auto.amountMinor / 10 ** r.decimals).toFixed(r.decimals) : "自动"
                      }
                      inputMode="decimal"
                      className="input py-2 text-[13.5px]"
                    />
                  </div>
                  <div>
                    <label className="label text-[11.5px]">划线价</label>
                    <input
                      name={`compare_${r.code}`}
                      defaultValue={
                        override && override.compareAtMinor > 0
                          ? (override.compareAtMinor / 10 ** r.decimals).toFixed(r.decimals)
                          : ""
                      }
                      inputMode="decimal"
                      className="input py-2 text-[13.5px]"
                    />
                  </div>
                </div>
              );
            })}
          </section>

          {/* 清关信息 */}
          <section className="card space-y-3 p-5">
            <h2 className="text-[15px] font-medium">跨境申报信息</h2>
            <div>
              <label className="label">HS 编码</label>
              <input name="hsCode" defaultValue={product?.hsCode ?? ""} className="input py-2.5 font-mono text-[13.5px]" />
            </div>
            <div>
              <label className="label">申报品名（英文）</label>
              <input name="declaredNameEn" defaultValue={product?.declaredNameEn ?? ""} className="input py-2.5 text-[14px]" />
            </div>
            <div>
              <label className="label">申报价值（USD）</label>
              <input
                name="declaredValueUsd"
                defaultValue={((product?.declaredValueUsd ?? 0) / 100).toFixed(2)}
                inputMode="decimal"
                className="input py-2.5 text-[14px]"
              />
              <p className="mt-1 text-[12px] text-ink-500">
                申报价值须真实合规，低报会导致查验、罚款甚至退运。
              </p>
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}
