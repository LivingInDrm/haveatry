import { redirect } from "next/navigation";
import { getAdminSession, type AdminSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatMinor, type MoneyFormat } from "@/lib/money";

export async function requireAdminPage(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  return session;
}

/** 后台统一用人民币口径汇总，便于商家看整体经营 */
export const CNY: MoneyFormat = {
  currency: "CNY",
  symbol: "¥",
  decimals: 2,
  symbolPrefix: true,
  thousandSep: ",",
  decimalSep: ".",
};

export function cny(cents: number): string {
  return formatMinor(cents, CNY);
}

/** 当地货币最小单位 → 人民币分 */
export function toCnyCents(amountMinor: number, fxRate: number, decimals: number): number {
  if (fxRate <= 0) return 0;
  return Math.round(((amountMinor / 10 ** decimals) / fxRate) * 100);
}

export async function regionMoneyMap(): Promise<
  Map<string, MoneyFormat & { fxRate: number; code: string; nameZh: string }>
> {
  const regions = await prisma.region.findMany();
  return new Map(
    regions.map((r) => [
      r.id,
      {
        currency: r.currency,
        symbol: r.symbol,
        decimals: r.decimals,
        symbolPrefix: r.symbolPrefix,
        thousandSep: r.thousandSep,
        decimalSep: r.decimalSep,
        fxRate: r.fxRate,
        code: r.code,
        nameZh: r.nameZh,
      },
    ]),
  );
}

export const ORDER_STATUS_ZH: Record<string, string> = {
  pending: "待支付",
  paid: "待发货",
  fulfilled: "已打包",
  shipped: "已发货",
  delivered: "已完成",
  cancelled: "已取消",
  refunded: "已退款",
};

export const PAYMENT_STATUS_ZH: Record<string, string> = {
  unpaid: "未支付",
  authorized: "已授权",
  paid: "已支付",
  failed: "支付失败",
  refunded: "已退款",
  partially_refunded: "部分退款",
};

export const STATUS_TONE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  paid: "bg-sky-100 text-sky-800",
  fulfilled: "bg-indigo-100 text-indigo-800",
  shipped: "bg-violet-100 text-violet-800",
  delivered: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-stone-200 text-stone-600",
  refunded: "bg-rose-100 text-rose-800",
};

export function formatDateTime(d: Date): string {
  return d.toISOString().slice(0, 16).replace("T", " ");
}

export function formatDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
