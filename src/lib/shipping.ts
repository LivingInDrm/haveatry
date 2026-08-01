import type { RegionCode } from "@/lib/markets";

export type Carrier = {
  code: string;
  nameZh: string;
  nameEn: string;
  /** 运单号查询地址模板，{no} 会被替换 */
  trackingUrl: string;
  regions: RegionCode[];
};

/** 东南亚四国主流末端派送商 */
export const CARRIERS: Carrier[] = [
  {
    code: "jt",
    nameZh: "极兔速递 J&T",
    nameEn: "J&T Express",
    trackingUrl: "https://www.jtexpress.sg/index/query/gzquery.html?bills={no}",
    regions: ["SG", "MY", "TH", "ID"],
  },
  {
    code: "ninjavan",
    nameZh: "Ninja Van",
    nameEn: "Ninja Van",
    trackingUrl: "https://www.ninjavan.co/en-sg/tracking?id={no}",
    regions: ["SG", "MY", "ID"],
  },
  {
    code: "flash",
    nameZh: "Flash Express",
    nameEn: "Flash Express",
    trackingUrl: "https://www.flashexpress.com/fle/tracking?se={no}",
    regions: ["TH"],
  },
  {
    code: "kerry",
    nameZh: "Kerry Express (KEX)",
    nameEn: "KEX Express",
    trackingUrl: "https://th.kerryexpress.com/en/track/?track={no}",
    regions: ["TH"],
  },
  {
    code: "jne",
    nameZh: "JNE",
    nameEn: "JNE Express",
    trackingUrl: "https://www.jne.co.id/tracking-package?code={no}",
    regions: ["ID"],
  },
  {
    code: "sicepat",
    nameZh: "SiCepat",
    nameEn: "SiCepat Ekspres",
    trackingUrl: "https://www.sicepat.com/checkAwb?awb={no}",
    regions: ["ID"],
  },
  {
    code: "poslaju",
    nameZh: "Pos Laju",
    nameEn: "Pos Laju",
    trackingUrl: "https://www.pos.com.my/send/track/?tracking_no={no}",
    regions: ["MY"],
  },
  {
    code: "singpost",
    nameZh: "新加坡邮政",
    nameEn: "SingPost",
    trackingUrl: "https://www.singpost.com/track-items?tracking_number={no}",
    regions: ["SG"],
  },
];

const BY_CODE = new Map(CARRIERS.map((c) => [c.code, c]));

export function getCarrier(code: string): Carrier | undefined {
  return BY_CODE.get(code);
}

export function trackingUrl(carrierCode: string, trackingNo: string): string {
  const c = BY_CODE.get(carrierCode);
  return c ? c.trackingUrl.replace("{no}", encodeURIComponent(trackingNo)) : "#";
}

export function carriersForRegion(region: RegionCode): Carrier[] {
  return CARRIERS.filter((c) => c.regions.includes(region));
}

/** 生成一个符合各家格式习惯的运单号（演示用；接入 API 后由承运商下发） */
export function generateTrackingNo(carrierCode: string): string {
  const digits = (n: number) =>
    Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");
  switch (carrierCode) {
    case "jt":
      return `JT${digits(13)}`;
    case "ninjavan":
      return `NVSG${digits(9)}`;
    case "flash":
      return `TH${digits(11)}`;
    case "jne":
      return `JP${digits(12)}`;
    case "sicepat":
      return `00${digits(10)}`;
    case "poslaju":
      return `EP${digits(9)}MY`;
    case "singpost":
      return `SG${digits(9)}SG`;
    default:
      return `TRK${digits(12)}`;
  }
}

export type TrackingStep = {
  status: string;
  message: string;
  location: string;
  offsetHours: number;
};

/**
 * 跨境到东南亚的典型轨迹节点。
 * TRACKING_PROVIDER=mock 时用它生成演示轨迹；接 TrackingMore/17Track 后换成真实数据。
 */
export function mockTrackingSteps(region: RegionCode): TrackingStep[] {
  const hub: Record<RegionCode, string> = {
    SG: "Singapore Changi",
    MY: "Kuala Lumpur KLIA",
    TH: "Bangkok Suvarnabhumi",
    ID: "Jakarta Soekarno-Hatta",
  };
  const city: Record<RegionCode, string> = {
    SG: "Singapore",
    MY: "Petaling Jaya",
    TH: "Bangkok",
    ID: "Jakarta Selatan",
  };
  return [
    { status: "pending", message: "Order picked up from warehouse", location: "Shenzhen, CN", offsetHours: 0 },
    { status: "in_transit", message: "Departed origin facility", location: "Shenzhen, CN", offsetHours: 14 },
    { status: "in_transit", message: "Customs clearance completed", location: hub[region], offsetHours: 46 },
    { status: "in_transit", message: "Arrived at local sorting centre", location: city[region], offsetHours: 62 },
    { status: "out_for_delivery", message: "Out for delivery", location: city[region], offsetHours: 80 },
    { status: "delivered", message: "Delivered — signed by recipient", location: city[region], offsetHours: 86 },
  ];
}
