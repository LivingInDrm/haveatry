/**
 * 金额一律用「当地货币最小单位」的整数存储与计算，避免浮点误差。
 * 注意印尼盾 IDR 没有小数位（decimals = 0），Rp 129.000 存的就是 129000。
 */

export type MoneyFormat = {
  currency: string;
  symbol: string;
  decimals: number;
  symbolPrefix: boolean;
  thousandSep: string;
  decimalSep: string;
};

export function formatMinor(amountMinor: number, f: MoneyFormat): string {
  const negative = amountMinor < 0;
  const abs = Math.abs(Math.round(amountMinor));
  const divisor = 10 ** f.decimals;
  const whole = Math.floor(abs / divisor);
  const frac = abs % divisor;

  let out = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, f.thousandSep);
  if (f.decimals > 0) {
    out += f.decimalSep + frac.toString().padStart(f.decimals, "0");
  }

  const withSymbol = f.symbolPrefix ? `${f.symbol}${out}` : `${out} ${f.symbol}`;
  return negative ? `-${withSymbol}` : withSymbol;
}

/** 人民币「分」→ 当地货币最小单位。fxRate = 1 CNY 兑多少当地货币。 */
export function cnyToMinor(cnyCents: number, fxRate: number, decimals: number): number {
  const localeUnits = (cnyCents / 100) * fxRate; // 当地货币「元」
  return Math.round(localeUnits * 10 ** decimals);
}

/**
 * 心理定价取整：
 * - 2 位小数货币（SGD/MYR/THB）→ 收敛到 .90 结尾
 * - 0 位小数货币（IDR）→ 收敛到千位，末尾 900
 * 避免出现 S$18.37 这种自动换算味很重的价格。
 */
export function charmPrice(amountMinor: number, decimals: number): number {
  if (decimals === 0) {
    // IDR：向上取到最近的 1000，再减 100 → 例如 128900
    const k = Math.max(1, Math.ceil(amountMinor / 1000));
    return k * 1000 - 100;
  }
  const unit = 10 ** decimals; // 一个货币单位对应多少最小单位
  const whole = Math.max(1, Math.ceil(amountMinor / unit));
  return whole * unit - Math.round(unit * 0.1); // xx.90
}

/** 百分比（万分比）计算手续费 */
export function feeFromBps(amountMinor: number, bps: number): number {
  return Math.round((amountMinor * bps) / 10000);
}

/**
 * 从含税价里拆出税额（东南亚 B2C 普遍含税展示）。
 * taxInclusive=true  → tax = total * r / (1 + r)
 * taxInclusive=false → tax = total * r
 */
export function computeTax(taxableMinor: number, rate: number, inclusive: boolean): number {
  if (rate <= 0 || taxableMinor <= 0) return 0;
  return inclusive
    ? Math.round((taxableMinor * rate) / (1 + rate))
    : Math.round(taxableMinor * rate);
}
