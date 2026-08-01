/**
 * EMVCo 二维码报文构造（PayNow / PromptPay / QRIS 都基于同一标准）。
 * 生成的是真实格式的 payload，接入正式收单机构后只需替换商户号即可。
 * 参考：EMV® QR Code Specification for Payment Systems (MPM) v1.1
 */

function tlv(id: string, value: string): string {
  const len = value.length.toString().padStart(2, "0");
  return `${id}${len}${value}`;
}

/** CRC-16/CCITT-FALSE，EMVCo 规定的校验算法 */
export function crc16(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export type EmvOptions = {
  /** 商户收款标识：PayNow=UEN, PromptPay=手机号/税号, QRIS=NMID */
  merchantId: string;
  merchantName: string;
  merchantCity: string;
  countryCode: string;
  currencyNumeric: string;
  /** 金额，货币「元」为单位的字符串，如 "39.90" */
  amount: string;
  reference: string;
  scheme: "paynow" | "promptpay" | "qris";
};

const SCHEME_AID: Record<EmvOptions["scheme"], { id: string; aid: string }> = {
  // 26–51 为商户账户信息模板，各国方案占用不同 ID
  paynow: { id: "26", aid: "SG.PAYNOW" },
  promptpay: { id: "29", aid: "A000000677010111" },
  qris: { id: "26", aid: "ID.CO.QRIS.WWW" },
};

export function buildEmvPayload(o: EmvOptions): string {
  const scheme = SCHEME_AID[o.scheme];

  const account =
    o.scheme === "promptpay"
      ? tlv("00", scheme.aid) + tlv("01", o.merchantId)
      : tlv("00", scheme.aid) + tlv("01", o.merchantId) + tlv("02", "1"); // 02=可编辑金额标志

  let payload =
    tlv("00", "01") + // Payload Format Indicator
    tlv("01", "12") + // 12 = 动态二维码（一次性）
    tlv(scheme.id, account) +
    tlv("52", "5732") + // MCC 5732 家居/电器零售
    tlv("53", o.currencyNumeric) +
    tlv("54", o.amount) +
    tlv("58", o.countryCode) +
    tlv("59", o.merchantName.slice(0, 25)) +
    tlv("60", o.merchantCity.slice(0, 15)) +
    tlv("62", tlv("01", o.reference.slice(0, 25)));

  payload += "6304";
  return payload + crc16(payload);
}

/** ISO 4217 数字代码 */
export const CURRENCY_NUMERIC: Record<string, string> = {
  SGD: "702",
  THB: "764",
  IDR: "360",
  MYR: "458",
  CNY: "156",
  USD: "840",
};
