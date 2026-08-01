import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { CATEGORIES, PRODUCTS, REVIEWS, type SeedProduct } from "./data/catalog";

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// 区域配置：汇率、税率、免邮门槛、COD 规则
// 税率参考各国现行跨境 B2C 政策，上线前请与你的税务顾问确认。
// ---------------------------------------------------------------------------
const REGIONS = [
  {
    code: "SG",
    nameZh: "新加坡",
    nameEn: "Singapore",
    currency: "SGD",
    decimals: 2,
    symbol: "S$",
    symbolPrefix: true,
    thousandSep: ",",
    decimalSep: ".",
    fxRate: 0.185, // 1 CNY ≈ 0.185 SGD
    defaultLocale: "en",
    locales: "en,zh",
    taxRate: 0.09, // GST 9%
    taxName: "GST",
    taxInclusive: true,
    deMinimisMinor: 0, // 新加坡已取消低价值货物免税
    freeShippingMinor: 6000, // S$60
    codEnabled: false, // 新加坡 COD 极少使用
    codFeeMinor: 0,
    codMaxMinor: 0,
    supportPhone: "+65 8000 1234",
    supportChannel: "WhatsApp",
    sortOrder: 1,
  },
  {
    code: "MY",
    nameZh: "马来西亚",
    nameEn: "Malaysia",
    currency: "MYR",
    decimals: 2,
    symbol: "RM",
    symbolPrefix: true,
    thousandSep: ",",
    decimalSep: ".",
    fxRate: 0.6,
    defaultLocale: "en",
    locales: "en,ms,zh",
    taxRate: 0.1, // LVG 低价值货物税 10%
    taxName: "LVG",
    taxInclusive: true,
    deMinimisMinor: 0,
    freeShippingMinor: 12000, // RM120
    codEnabled: true,
    codFeeMinor: 300, // RM3
    codMaxMinor: 80000, // RM800
    supportPhone: "+60 3-8000 1234",
    supportChannel: "WhatsApp",
    sortOrder: 2,
  },
  {
    code: "TH",
    nameZh: "泰国",
    nameEn: "Thailand",
    currency: "THB",
    decimals: 2,
    symbol: "฿",
    symbolPrefix: true,
    thousandSep: ",",
    decimalSep: ".",
    fxRate: 4.9,
    defaultLocale: "th",
    locales: "th,en",
    taxRate: 0.07, // VAT 7%
    taxName: "VAT",
    taxInclusive: true,
    deMinimisMinor: 0,
    freeShippingMinor: 59000, // ฿590
    codEnabled: true,
    codFeeMinor: 2000, // ฿20
    codMaxMinor: 500000, // ฿5,000
    supportPhone: "+66 2 000 1234",
    supportChannel: "LINE",
    sortOrder: 3,
  },
  {
    code: "ID",
    nameZh: "印度尼西亚",
    nameEn: "Indonesia",
    currency: "IDR",
    decimals: 0, // 印尼盾无小数位
    symbol: "Rp",
    symbolPrefix: true,
    thousandSep: ".",
    decimalSep: ",",
    fxRate: 2250,
    defaultLocale: "id",
    locales: "id,en",
    taxRate: 0.11, // PPN 11%
    taxName: "PPN",
    taxInclusive: true,
    deMinimisMinor: 0,
    freeShippingMinor: 250000, // Rp250.000
    codEnabled: true,
    codFeeMinor: 10000, // Rp10.000
    codMaxMinor: 2000000, // Rp2.000.000
    supportPhone: "+62 21 5000 1234",
    supportChannel: "WhatsApp",
    sortOrder: 4,
  },
];

const SHIPPING: Record<string, { code: string; nameZh: string; nameEn: string; carrier: string; base: number; perHalfKg: number; min: number; max: number; cod: boolean }[]> = {
  SG: [
    { code: "standard", nameZh: "标准配送", nameEn: "Standard Delivery", carrier: "ninjavan", base: 390, perHalfKg: 90, min: 3, max: 6, cod: false },
    { code: "express", nameZh: "次日达", nameEn: "Next-Day Express", carrier: "jt", base: 890, perHalfKg: 150, min: 1, max: 2, cod: false },
  ],
  MY: [
    { code: "standard", nameZh: "标准配送", nameEn: "Standard Delivery", carrier: "jt", base: 890, perHalfKg: 200, min: 4, max: 8, cod: true },
    { code: "express", nameZh: "加急配送", nameEn: "Express Delivery", carrier: "poslaju", base: 1590, perHalfKg: 350, min: 2, max: 4, cod: true },
  ],
  TH: [
    { code: "standard", nameZh: "标准配送", nameEn: "Standard Delivery", carrier: "flash", base: 4900, perHalfKg: 1200, min: 5, max: 9, cod: true },
    { code: "express", nameZh: "加急配送", nameEn: "Express Delivery", carrier: "kerry", base: 9900, perHalfKg: 2000, min: 3, max: 5, cod: true },
  ],
  ID: [
    { code: "standard", nameZh: "标准配送", nameEn: "Reguler", carrier: "jne", base: 25000, perHalfKg: 6000, min: 6, max: 12, cod: true },
    { code: "express", nameZh: "加急配送", nameEn: "Express", carrier: "sicepat", base: 45000, perHalfKg: 11000, min: 4, max: 7, cod: true },
  ],
};

const PAYMENTS: Record<string, { code: string; nameZh: string; nameEn: string; provider: string; flow: string; icon: string; feeBps: number; hintEn?: string }[]> = {
  SG: [
    { code: "paynow", nameZh: "PayNow 扫码", nameEn: "PayNow", provider: "mock", flow: "qr", icon: "📲", feeBps: 50, hintEn: "Scan with any Singapore banking app" },
    { code: "card", nameZh: "信用卡", nameEn: "Credit / Debit Card", provider: "stripe", flow: "card", icon: "💳", feeBps: 340, hintEn: "Visa, Mastercard, Amex" },
    { code: "grabpay", nameZh: "GrabPay", nameEn: "GrabPay", provider: "stripe", flow: "redirect", icon: "🟢", feeBps: 290 },
    { code: "atome", nameZh: "Atome 分期", nameEn: "Atome — 3 interest-free payments", provider: "mock", flow: "redirect", icon: "🅰️", feeBps: 480, hintEn: "Split into 3 payments, 0% interest" },
  ],
  MY: [
    { code: "fpx", nameZh: "FPX 网银转账", nameEn: "FPX Online Banking", provider: "mock", flow: "redirect", icon: "🏦", feeBps: 120, hintEn: "Maybank2u, CIMB Clicks, Public Bank and more" },
    { code: "tng", nameZh: "Touch 'n Go 电子钱包", nameEn: "Touch 'n Go eWallet", provider: "mock", flow: "qr", icon: "💠", feeBps: 150 },
    { code: "card", nameZh: "信用卡", nameEn: "Credit / Debit Card", provider: "stripe", flow: "card", icon: "💳", feeBps: 320 },
    { code: "cod", nameZh: "货到付款", nameEn: "Cash on Delivery", provider: "cod", flow: "offline", icon: "💵", feeBps: 0, hintEn: "Pay the courier in cash when your parcel arrives" },
  ],
  TH: [
    { code: "promptpay", nameZh: "PromptPay 扫码", nameEn: "PromptPay QR", provider: "mock", flow: "qr", icon: "📲", feeBps: 60, hintEn: "Scan with any Thai banking app" },
    { code: "truemoney", nameZh: "TrueMoney 钱包", nameEn: "TrueMoney Wallet", provider: "mock", flow: "redirect", icon: "🔴", feeBps: 200 },
    { code: "card", nameZh: "信用卡", nameEn: "Credit / Debit Card", provider: "stripe", flow: "card", icon: "💳", feeBps: 350 },
    { code: "cod", nameZh: "货到付款", nameEn: "Cash on Delivery", provider: "cod", flow: "offline", icon: "💵", feeBps: 0, hintEn: "Pay the courier in cash when your parcel arrives" },
  ],
  ID: [
    { code: "qris", nameZh: "QRIS 扫码", nameEn: "QRIS", provider: "mock", flow: "qr", icon: "📲", feeBps: 70, hintEn: "Scan with GoPay, OVO, DANA, ShopeePay or any bank app" },
    { code: "va_bca", nameZh: "BCA 虚拟账户", nameEn: "BCA Virtual Account", provider: "mock", flow: "redirect", icon: "🏦", feeBps: 100, hintEn: "Transfer to a dedicated virtual account number" },
    { code: "dana", nameZh: "DANA 钱包", nameEn: "DANA", provider: "mock", flow: "redirect", icon: "🔵", feeBps: 180 },
    { code: "cod", nameZh: "货到付款", nameEn: "Bayar di Tempat (COD)", provider: "cod", flow: "offline", icon: "💵", feeBps: 0, hintEn: "Pay the courier in cash when your parcel arrives" },
  ],
};

const WAREHOUSES = [
  { code: "CN-SZ", nameZh: "深圳中心仓（直发）", country: "CN", address: "深圳市宝安区福永街道跨境电商产业园 A 栋" },
  { code: "SG-WH", nameZh: "新加坡海外仓", country: "SG", address: "12 Tuas Ave 8, Singapore 639247" },
  { code: "MY-WH", nameZh: "马来西亚海外仓", country: "MY", address: "Jalan Puchong, Selangor 47100" },
  { code: "TH-WH", nameZh: "泰国海外仓", country: "TH", address: "Bang Na-Trat Rd, Bangkok 10260" },
  { code: "ID-WH", nameZh: "印尼海外仓", country: "ID", address: "Jl. Raya Bekasi, Jakarta Timur 13920" },
];

function slugKindFor(cat: string) {
  return cat;
}

/** 名称/文案不齐全时的兜底：只写有值的语言，取值时自动回落英文 */
function translationRows(p: SeedProduct) {
  const rows: {
    locale: string;
    name: string;
    tagline: string;
    description: string;
    highlights: string;
    specs: string;
    seoTitle: string;
    seoDesc: string;
  }[] = [];

  const push = (locale: string, name: string, tagline: string, desc: string, hl: string[], specs: [string, string][]) => {
    rows.push({
      locale,
      name,
      tagline,
      description: desc,
      highlights: hl.join("\n"),
      specs: JSON.stringify(specs.map(([k, v]) => ({ k, v }))),
      seoTitle: `${name} | ${tagline}`,
      seoDesc: desc.slice(0, 155),
    });
  };

  push("en", p.en.name, p.en.tagline, p.en.description ?? "", p.en.highlights, p.en.specs);
  push("zh", p.zh.name, p.zh.tagline, p.zh.description ?? "", p.zh.highlights, p.zh.specs);
  for (const loc of ["th", "id", "ms"] as const) {
    const l = p[loc];
    if (l) push(loc, l.name, l.tagline, p.en.description ?? "", p.en.highlights, p.en.specs);
  }
  return rows;
}

async function reset() {
  // 顺序遵循外键依赖
  await prisma.shipmentEvent.deleteMany();
  await prisma.shipment.deleteMany();
  await prisma.orderEvent.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.address.deleteMany();
  await prisma.review.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.productPrice.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.productTranslation.deleteMany();
  await prisma.product.deleteMany();
  await prisma.categoryTranslation.deleteMany();
  await prisma.category.deleteMany();
  await prisma.couponRegion.deleteMany();
  await prisma.coupon.deleteMany();
  await prisma.shippingMethod.deleteMany();
  await prisma.paymentMethod.deleteMany();
  await prisma.warehouse.deleteMany();
  await prisma.region.deleteMany();
  await prisma.contentBlock.deleteMany();
  await prisma.adminUser.deleteMany();
  await prisma.setting.deleteMany();
}

async function main() {
  console.log("🧹  清空旧数据…");
  await reset();

  console.log("🌏  写入区域配置…");
  const regions = new Map<string, string>();
  for (const r of REGIONS) {
    const created = await prisma.region.create({ data: r });
    regions.set(r.code, created.id);
  }

  console.log("🏬  写入仓库…");
  const warehouses = new Map<string, string>();
  for (const w of WAREHOUSES) {
    const created = await prisma.warehouse.create({ data: w });
    warehouses.set(w.code, created.id);
  }

  console.log("🚚  写入物流与支付方式…");
  for (const [code, methods] of Object.entries(SHIPPING)) {
    const regionId = regions.get(code)!;
    for (const [i, m] of methods.entries()) {
      await prisma.shippingMethod.create({
        data: {
          regionId,
          code: m.code,
          nameZh: m.nameZh,
          nameEn: m.nameEn,
          carrierCode: m.carrier,
          baseMinor: m.base,
          perHalfKgMinor: m.perHalfKg,
          freeOverMinor: 0,
          minDays: m.min,
          maxDays: m.max,
          codSupported: m.cod,
          sortOrder: i,
        },
      });
    }
  }
  for (const [code, methods] of Object.entries(PAYMENTS)) {
    const regionId = regions.get(code)!;
    for (const [i, m] of methods.entries()) {
      await prisma.paymentMethod.create({
        data: {
          regionId,
          code: m.code,
          nameZh: m.nameZh,
          nameEn: m.nameEn,
          provider: m.provider,
          flow: m.flow,
          icon: m.icon,
          feeBps: m.feeBps,
          hintEn: m.hintEn ?? null,
          sortOrder: i,
        },
      });
    }
  }

  console.log("🗂   写入分类…");
  const categories = new Map<string, string>();
  for (const [i, c] of CATEGORIES.entries()) {
    const created = await prisma.category.create({
      data: {
        slug: c.slug,
        nameZh: c.nameZh,
        icon: c.icon,
        sortOrder: i,
        translations: {
          create: [
            { locale: "en", name: c.en },
            { locale: "zh", name: c.nameZh },
            { locale: "th", name: c.th },
            { locale: "id", name: c.id },
            { locale: "ms", name: c.ms },
          ],
        },
      },
    });
    categories.set(c.slug, created.id);
  }

  console.log(`📦  写入 ${PRODUCTS.length} 个商品…`);
  const skuToProduct = new Map<string, string>();
  const variantIds: { id: string; sku: string }[] = [];

  for (const [idx, p] of PRODUCTS.entries()) {
    const product = await prisma.product.create({
      data: {
        slug: p.slug,
        sku: p.sku,
        nameZh: p.zh.name,
        categoryId: categories.get(p.category)!,
        basePriceCny: Math.round(p.price * 100),
        costCny: Math.round(p.cost * 100),
        compareAtCny: Math.round(p.compareAt * 100),
        weightG: p.weightG,
        lengthCm: p.dims[0],
        widthCm: p.dims[1],
        heightCm: p.dims[2],
        hsCode: p.hsCode,
        declaredNameEn: p.en.name,
        declaredValueUsd: Math.round(p.cost * 0.14 * 100),
        colorHex: p.color,
        featured: !!p.featured,
        sortOrder: idx,
        soldCount: 40 + ((idx * 37) % 460),
        ratingSum: 0,
        ratingCount: 0,
        translations: { create: translationRows(p) },
        images: {
          create: [1, 2, 3].map((n) => ({
            seed: `${p.sku}-${n}`,
            alt: p.en.name,
            sortOrder: n - 1,
          })),
        },
      },
    });
    skuToProduct.set(p.sku, product.id);

    const variants = p.variants
      ? p.variants.values.map(([zh, en, delta], i) => ({
          sku: `${p.sku}-${i + 1}`,
          optionName: p.variants!.name,
          optionNameEn: p.variants!.nameEn,
          optionValue: zh,
          optionValueEn: en,
          priceDeltaCny: Math.round(delta * 100),
          sortOrder: i,
        }))
      : [
          {
            sku: `${p.sku}-1`,
            optionName: "规格",
            optionNameEn: "Option",
            optionValue: "默认",
            optionValueEn: "Default",
            priceDeltaCny: 0,
            sortOrder: 0,
          },
        ];

    for (const v of variants) {
      const created = await prisma.productVariant.create({
        data: { ...v, productId: product.id },
      });
      variantIds.push({ id: created.id, sku: created.sku });

      // 国内直发仓：全区域共享
      await prisma.inventory.create({
        data: {
          variantId: created.id,
          warehouseId: warehouses.get("CN-SZ")!,
          regionId: null,
          quantity: 300 + ((idx * 13) % 200),
          lowStockAt: 30,
        },
      });
      // 海外仓：按区域备货，制造几个低库存样本让后台预警有内容
      for (const rc of ["SG", "MY", "TH", "ID"]) {
        const qty = idx % 7 === 0 && rc === "SG" ? 3 : 20 + ((idx * 11 + rc.charCodeAt(0)) % 60);
        await prisma.inventory.create({
          data: {
            variantId: created.id,
            warehouseId: warehouses.get(`${rc}-WH`)!,
            regionId: regions.get(rc)!,
            quantity: qty,
            lowStockAt: 8,
          },
        });
      }
    }

    void slugKindFor(p.category);
  }

  // 区域人工定价示例：泰国把爆款做成引流价，印尼按整千定价
  console.log("💰  写入区域定价示例…");
  const priceOverrides: [string, string, number, number][] = [
    ["HT-BA-5001", "TH", 34900, 49900],
    ["HT-ST-1006", "TH", 24900, 34900],
    ["HT-BD-3002", "ID", 429000, 599000],
    ["HT-CL-6001", "ID", 349000, 479000],
  ];
  for (const [sku, rc, amount, compareAt] of priceOverrides) {
    const productId = skuToProduct.get(sku);
    if (!productId) continue;
    await prisma.productPrice.create({
      data: { productId, regionId: regions.get(rc)!, amountMinor: amount, compareAtMinor: compareAt },
    });
  }

  console.log("⭐  写入评价…");
  for (const r of REVIEWS) {
    const productId = skuToProduct.get(r.sku);
    if (!productId) continue;
    await prisma.review.create({
      data: {
        productId,
        authorName: r.author,
        regionCode: r.region,
        rating: r.rating,
        title: r.title,
        body: r.body,
        verified: true,
      },
    });
    await prisma.product.update({
      where: { id: productId },
      data: { ratingSum: { increment: r.rating }, ratingCount: { increment: 1 } },
    });
  }

  console.log("🎟   写入优惠券…");
  const welcome = await prisma.coupon.create({
    data: { code: "WELCOME10", type: "percent", value: 10, maxDiscountCny: 8000, usageLimit: 0, perCustomer: 1 },
  });
  const freeship = await prisma.coupon.create({
    data: { code: "FREESHIP", type: "free_shipping", value: 0, minSubtotalCny: 15000 },
  });
  const raya = await prisma.coupon.create({
    data: { code: "RAYA15", type: "percent", value: 15, minSubtotalCny: 30000, maxDiscountCny: 15000, usageLimit: 500 },
  });
  for (const c of [welcome, freeship]) {
    for (const rid of regions.values()) {
      await prisma.couponRegion.create({ data: { couponId: c.id, regionId: rid } });
    }
  }
  // 开斋节券只在马来与印尼有效
  for (const rc of ["MY", "ID"]) {
    await prisma.couponRegion.create({ data: { couponId: raya.id, regionId: regions.get(rc)! } });
  }

  console.log("👤  写入后台账号…");
  await prisma.adminUser.create({
    data: {
      email: "admin@nestora.shop",
      name: "店长",
      passwordHash: bcrypt.hashSync("admin12345", 10),
      role: "owner",
    },
  });
  await prisma.adminUser.create({
    data: {
      email: "ops@nestora.shop",
      name: "运营小李",
      passwordHash: bcrypt.hashSync("ops12345", 10),
      role: "ops",
    },
  });

  console.log("📝  写入站点内容…");
  const policies: [string, string, string, string][] = [
    ["shipping", "en", "Shipping", "We ship from regional warehouses in Singapore, Malaysia, Thailand and Indonesia, with backup stock dispatched from Shenzhen.\n\nStandard delivery arrives in 3–12 business days depending on your country; express options are shown at checkout. You will receive a tracking number by email as soon as your parcel leaves our warehouse.\n\nDuties and local taxes are already included in the price you see — there is nothing extra to pay on delivery, unless you chose cash on delivery."],
    ["returns", "en", "Returns & refunds", "You may return any unused item in its original packaging within 7 days of delivery.\n\nContact us with your order number and we will arrange a free pickup with the courier. Refunds are issued to the original payment method within 5–10 business days of us receiving the item.\n\nFor hygiene reasons, bedding that has been removed from its packaging and used cannot be returned unless it is faulty."],
    ["about", "en", "About us", "We design and source home essentials for apartments in Southeast Asia — small spaces, high humidity, and not much patience for clutter.\n\nEvery product is tested against the climate it will live in: bamboo that won't warp, storage that won't grow mould, textiles that breathe when it's 32 °C at midnight.\n\nWe stock locally in all four markets so your order arrives in days, not weeks."],
    ["faq", "en", "FAQ", "**How long does delivery take?**\nStandard delivery is 3–6 days in Singapore, 4–8 in Malaysia, 5–9 in Thailand and 6–12 in Indonesia. Express options are faster and shown at checkout.\n\n**Can I pay cash on delivery?**\nYes, in Malaysia, Thailand and Indonesia. A small handling fee applies and there is a maximum order value.\n\n**Are taxes included?**\nYes. The price you see includes local GST/SST/VAT/PPN. No surprise charges on delivery.\n\n**Can I change my address after ordering?**\nContact us within 12 hours of ordering and we will update it if the parcel has not yet shipped."],
  ];
  for (const [slug, locale, title, body] of policies) {
    await prisma.contentBlock.create({
      data: { kind: "page", slug, locale, title, body, regionCode: null },
    });
  }

  await prisma.setting.createMany({
    data: [
      { key: "store.name", value: process.env.SITE_NAME || "Nestora" },
      { key: "store.email", value: "hello@nestora.shop" },
      { key: "store.newsletterDiscount", value: "10" },
      { key: "store.currencyBase", value: "CNY" },
    ],
  });

  console.log("🧾  生成示例订单…");
  await seedOrders(regions);

  const counts = {
    区域: await prisma.region.count(),
    商品: await prisma.product.count(),
    SKU: await prisma.productVariant.count(),
    订单: await prisma.order.count(),
    评价: await prisma.review.count(),
  };
  console.log("\n✅  初始化完成", counts);
  console.log("\n   后台登录： http://localhost:3000/admin  ·  admin@nestora.shop / admin12345");
  console.log("   前台入口： http://localhost:3000  （按浏览器语言自动分流到对应市场）\n");
}

/** 造 60 天的历史订单，让后台看板与报表有真实分布 */
async function seedOrders(regions: Map<string, string>) {
  const products = await prisma.product.findMany({
    include: { variants: true, images: { take: 1, orderBy: { sortOrder: "asc" } }, translations: true, prices: true },
  });
  const regionRows = await prisma.region.findMany();
  const shipping = await prisma.shippingMethod.findMany();
  const payments = await prisma.paymentMethod.findMany();

  const NAMES: Record<string, [string, string, string, string][]> = {
    // [姓名, 城市, 州/省, 邮编]
    SG: [
      ["Tan Wei Ming", "Bedok", "", "460123"],
      ["Priya Raman", "Jurong East", "", "600201"],
      ["Nur Farhana", "Tampines", "", "520512"],
      ["Marcus Lee", "Bukit Timah", "", "269733"],
    ],
    MY: [
      ["Ahmad Faizal", "Petaling Jaya", "Selangor", "47301"],
      ["Lim Siew Ling", "George Town", "Pulau Pinang", "10450"],
      ["Nurul Izzah", "Shah Alam", "Selangor", "40150"],
      ["Ravi Kumar", "Johor Bahru", "Johor", "80100"],
    ],
    TH: [
      ["สมชาย ใจดี", "ห้วยขวาง", "กรุงเทพมหานคร", "10310"],
      ["ณัฐพร ศรีสุข", "เมืองเชียงใหม่", "เชียงใหม่", "50000"],
      ["ธนกร พงษ์ไพบูลย์", "บางนา", "กรุงเทพมหานคร", "10260"],
      ["พิมพ์ชนก วงศ์ทอง", "หาดใหญ่", "สงขลา", "90110"],
    ],
    ID: [
      ["Budi Santoso", "Kebayoran Baru", "DKI Jakarta", "12120"],
      ["Siti Rahayu", "Bandung Wetan", "Jawa Barat", "40115"],
      ["Agus Wijaya", "Gubeng", "Jawa Timur", "60281"],
      ["Dewi Lestari", "Denpasar Barat", "Bali", "80119"],
    ],
  };

  const STATUSES: [string, string, string][] = [
    // [status, paymentStatus, fulfillStatus]
    ["delivered", "paid", "delivered"],
    ["delivered", "paid", "delivered"],
    ["shipped", "paid", "shipped"],
    ["shipped", "paid", "shipped"],
    ["paid", "paid", "unfulfilled"],
    ["paid", "paid", "unfulfilled"],
    ["pending", "unpaid", "unfulfilled"],
    ["cancelled", "unpaid", "unfulfilled"],
  ];

  let seq = 0;
  for (let day = 59; day >= 0; day--) {
    // 周末与近期单量更高，让曲线像真实店铺
    const date = new Date(Date.now() - day * 86400_000);
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    const recency = 1 + (59 - day) / 59;
    const orderCount = Math.max(0, Math.round((weekend ? 3 : 2) * recency * (0.5 + ((day * 7919) % 100) / 100)));

    for (let n = 0; n < orderCount; n++) {
      seq++;
      const region = regionRows[(seq + day) % regionRows.length];
      const people = NAMES[region.code];
      const person = people[seq % people.length];
      const [status, paymentStatus, fulfillStatus] = STATUSES[seq % STATUSES.length];

      const ship = shipping.filter((s) => s.regionId === region.id)[seq % 2];
      const regionPayments = payments.filter((p) => p.regionId === region.id);
      const pay = regionPayments[seq % regionPayments.length];
      const isCod = pay.code === "cod";

      const itemCount = 1 + (seq % 3);
      const chosen = Array.from({ length: itemCount }, (_, i) => products[(seq * 3 + i * 7) % products.length]);

      let subtotal = 0;
      const items = chosen.map((p) => {
        const variant = p.variants[0];
        const override = p.prices.find((x) => x.regionId === region.id);
        const unit =
          override?.amountMinor ??
          Math.round(((p.basePriceCny / 100) * region.fxRate + variant.priceDeltaCny / 100) * 10 ** region.decimals);
        const qty = 1 + ((seq + p.sortOrder) % 2);
        subtotal += unit * qty;
        const tr = p.translations.find((t) => t.locale === region.defaultLocale) ?? p.translations.find((t) => t.locale === "en");
        return {
          productId: p.id,
          variantId: variant.id,
          nameSnapshot: tr?.name ?? p.nameZh,
          variantSnapshot: variant.optionValueEn,
          skuSnapshot: variant.sku,
          imageSeed: p.images[0]?.seed ?? "1",
          colorHex: p.colorHex,
          quantity: qty,
          unitPriceMinor: unit,
          totalMinor: unit * qty,
          costCny: p.costCny,
        };
      });

      const shipCost = subtotal >= region.freeShippingMinor ? 0 : ship.baseMinor;
      const codFee = isCod ? region.codFeeMinor : 0;
      const taxMinor = Math.round((subtotal * region.taxRate) / (1 + region.taxRate));
      const total = subtotal + shipCost + codFee;

      const ymd =
        String(date.getFullYear()).slice(2) +
        String(date.getMonth() + 1).padStart(2, "0") +
        String(date.getDate()).padStart(2, "0");

      const address = await prisma.address.create({
        data: {
          name: person[0],
          phone:
            region.code === "SG" ? "+65 8" + String(1000000 + (seq % 8999999))
            : region.code === "MY" ? "+60 12-" + String(3000000 + (seq % 6999999))
            : region.code === "TH" ? "+66 8" + String(10000000 + (seq % 89999999))
            : "+62 812-" + String(10000000 + (seq % 89999999)),
          line1: `${100 + (seq % 800)} Jalan Utama`,
          city: person[1],
          state: person[2] || null,
          postal: person[3],
          country: region.code,
        },
      });

      const order = await prisma.order.create({
        data: {
          number: `HT-${region.code}-${ymd}-${String(seq).padStart(4, "0")}`,
          regionId: region.id,
          locale: region.defaultLocale,
          currency: region.currency,
          decimals: region.decimals,
          email: `${person[0].toLowerCase().replace(/[^a-z]/g, "") || "customer"}${seq}@example.com`,
          phone: address.phone,
          shippingAddressId: address.id,
          billingAddressId: address.id,
          status,
          paymentStatus: isCod && status === "delivered" ? "paid" : paymentStatus,
          fulfillStatus,
          subtotalMinor: subtotal,
          discountMinor: 0,
          shippingMinor: shipCost,
          taxMinor,
          codFeeMinor: codFee,
          totalMinor: total,
          paymentMethodCode: pay.code,
          shippingMethodCode: ship.code,
          riskScore: isCod ? 25 + (seq % 40) : seq % 20,
          placedAt: date,
          paidAt: paymentStatus === "paid" ? date : null,
          shippedAt: fulfillStatus === "shipped" || fulfillStatus === "delivered" ? new Date(date.getTime() + 86400_000) : null,
          deliveredAt: fulfillStatus === "delivered" ? new Date(date.getTime() + 4 * 86400_000) : null,
          items: { create: items },
        },
      });

      await prisma.orderEvent.create({
        data: { orderId: order.id, type: "created", message: `订单创建（${pay.nameZh}）`, createdAt: date },
      });

      if (fulfillStatus === "shipped" || fulfillStatus === "delivered") {
        const carrier = ship.carrierCode;
        const trackingNo = `${carrier.slice(0, 2).toUpperCase()}${String(100000000000 + seq * 7919).slice(0, 12)}`;
        const shipment = await prisma.shipment.create({
          data: {
            orderId: order.id,
            carrierCode: carrier,
            trackingNo,
            status: fulfillStatus === "delivered" ? "delivered" : "in_transit",
            weightG: 800,
            shippedAt: new Date(date.getTime() + 86400_000),
            deliveredAt: fulfillStatus === "delivered" ? new Date(date.getTime() + 4 * 86400_000) : null,
          },
        });
        const steps: [string, string][] = [
          ["in_transit", "Departed origin facility"],
          ["in_transit", "Customs clearance completed"],
          ["in_transit", "Arrived at local sorting centre"],
          ["out_for_delivery", "Out for delivery"],
          ["delivered", "Delivered — signed by recipient"],
        ];
        const limit = fulfillStatus === "delivered" ? steps.length : 3;
        for (let s = 0; s < limit; s++) {
          await prisma.shipmentEvent.create({
            data: {
              shipmentId: shipment.id,
              status: steps[s][0],
              message: steps[s][1],
              location: region.nameEn,
              occurredAt: new Date(date.getTime() + (s + 1) * 20 * 3600_000),
            },
          });
        }
      }

      if (paymentStatus === "paid") {
        await prisma.payment.create({
          data: {
            orderId: order.id,
            provider: pay.provider,
            methodCode: pay.code,
            amountMinor: total,
            currency: region.currency,
            status: "succeeded",
            externalId: `seed_${order.number}`,
            createdAt: date,
          },
        });
      }
    }
  }

  // 把示例订单的销量回写到商品上
  const sold = await prisma.orderItem.groupBy({
    by: ["productId"],
    _sum: { quantity: true },
  });
  for (const s of sold) {
    await prisma.product.update({
      where: { id: s.productId },
      data: { soldCount: { increment: s._sum.quantity ?? 0 } },
    });
  }
  void regions;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
