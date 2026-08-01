import { prisma } from "@/lib/db";
import { getRegion, type RegionView } from "@/lib/catalog";
import { computeTotals } from "@/lib/totals";
import { getGateway } from "@/lib/payments";
import { generateTrackingNo, mockTrackingSteps } from "@/lib/shipping";
import type { Locale, RegionCode } from "@/lib/markets";
import type { Prisma } from "@prisma/client";

export type CheckoutInput = {
  regionCode: RegionCode;
  locale: Locale;
  cartToken: string;
  email: string;
  phone: string;
  name: string;
  taxId?: string;
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  postal: string;
  shippingMethodCode: string;
  paymentMethodCode: string;
  note?: string;
  /** 支付完成后跳回的地址模板，{number} 会被替换成订单号 */
  returnUrl: string;
};

export class CheckoutError extends Error {
  constructor(
    public code: string,
    message?: string,
  ) {
    super(message ?? code);
  }
}

async function nextOrderNumber(regionCode: string): Promise<string> {
  const now = new Date();
  const ymd =
    String(now.getFullYear()).slice(2) +
    String(now.getMonth() + 1).padStart(2, "0") +
    String(now.getDate()).padStart(2, "0");
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayCount = await prisma.order.count({ where: { placedAt: { gte: startOfDay } } });
  const seq = String(todayCount + 1).padStart(4, "0");
  return `HT-${regionCode}-${ymd}-${seq}`;
}

/**
 * 简易风控：东南亚 COD 拒收率高，把明显异常的订单标出来让运营先确认。
 * 评分越高越可疑，>= 60 建议人工复核。
 */
function riskScore(args: {
  cod: boolean;
  totalMinor: number;
  region: RegionView;
  phone: string;
  itemCount: number;
}): number {
  let score = 0;
  if (args.cod) score += 25;
  // COD 大额订单是拒收重灾区
  const bigOrder = args.region.codMaxMinor > 0 && args.totalMinor > args.region.codMaxMinor * 0.6;
  if (args.cod && bigOrder) score += 25;
  if (args.itemCount >= 6) score += 10;
  const digits = args.phone.replace(/\D/g, "");
  if (digits.length < 8) score += 30;
  if (/(\d)\1{5,}/.test(digits)) score += 25;
  return Math.min(100, score);
}

export async function createOrder(input: CheckoutInput) {
  const region = await getRegion(input.regionCode);

  const cart = await prisma.cart.findUnique({
    where: { token: input.cartToken },
    include: {
      items: {
        include: {
          product: { include: { translations: true, images: { orderBy: { sortOrder: "asc" }, take: 1 } } },
          variant: { include: { inventory: true } },
        },
      },
    },
  });
  if (!cart || cart.items.length === 0) throw new CheckoutError("EMPTY_CART");
  if (cart.regionId !== region.id) throw new CheckoutError("REGION_MISMATCH");

  const [shippingMethod, paymentMethod] = await Promise.all([
    prisma.shippingMethod.findUnique({
      where: { regionId_code: { regionId: region.id, code: input.shippingMethodCode } },
    }),
    prisma.paymentMethod.findUnique({
      where: { regionId_code: { regionId: region.id, code: input.paymentMethodCode } },
    }),
  ]);
  if (!shippingMethod?.active) throw new CheckoutError("BAD_SHIPPING_METHOD");
  if (!paymentMethod?.active) throw new CheckoutError("BAD_PAYMENT_METHOD");

  const isCod = paymentMethod.code === "cod";
  if (isCod && (!region.codEnabled || !shippingMethod.codSupported)) {
    throw new CheckoutError("COD_NOT_AVAILABLE");
  }

  // 库存校验
  for (const item of cart.items) {
    const stock = item.variant.inventory
      .filter((i) => i.regionId === null || i.regionId === region.id)
      .reduce((s, i) => s + Math.max(0, i.quantity - i.reserved), 0);
    if (stock < item.quantity) {
      throw new CheckoutError("OUT_OF_STOCK", item.variant.sku);
    }
  }

  const coupon = cart.couponCode
    ? await prisma.coupon.findUnique({ where: { code: cart.couponCode }, include: { regions: true } })
    : null;
  const couponValid =
    coupon && (coupon.regions.length === 0 || coupon.regions.some((r) => r.regionId === region.id))
      ? coupon
      : null;

  const lineInputs = cart.items.map((i) => ({
    unitPriceMinor: i.unitPriceMinor,
    quantity: i.quantity,
    weightG: i.product.weightG + i.variant.weightG,
  }));

  const totals = computeTotals({
    region,
    items: lineInputs,
    shipping: shippingMethod,
    coupon: couponValid,
    cod: isCod,
  });

  if (isCod && region.codMaxMinor > 0 && totals.totalMinor > region.codMaxMinor) {
    throw new CheckoutError("COD_LIMIT_EXCEEDED");
  }

  const number = await nextOrderNumber(region.code);
  const risk = riskScore({
    cod: isCod,
    totalMinor: totals.totalMinor,
    region,
    phone: input.phone,
    itemCount: cart.items.length,
  });

  const order = await prisma.$transaction(async (tx) => {
    const address = await tx.address.create({
      data: {
        name: input.name,
        phone: input.phone,
        taxId: input.taxId || null,
        line1: input.line1,
        line2: input.line2 || null,
        city: input.city,
        state: input.state || null,
        postal: input.postal,
        country: region.code,
      },
    });

    const created = await tx.order.create({
      data: {
        number,
        regionId: region.id,
        locale: input.locale,
        currency: region.currency,
        decimals: region.decimals,
        email: input.email,
        phone: input.phone,
        shippingAddressId: address.id,
        billingAddressId: address.id,
        status: "pending",
        paymentStatus: isCod ? "unpaid" : "unpaid",
        fulfillStatus: "unfulfilled",
        subtotalMinor: totals.subtotalMinor,
        discountMinor: totals.discountMinor,
        shippingMinor: totals.shippingMinor,
        taxMinor: totals.taxMinor,
        codFeeMinor: totals.codFeeMinor,
        totalMinor: totals.totalMinor,
        couponCode: couponValid?.code ?? null,
        paymentMethodCode: paymentMethod.code,
        shippingMethodCode: shippingMethod.code,
        riskScore: risk,
        note: input.note || null,
        items: {
          create: cart.items.map((i) => {
            const tr =
              i.product.translations.find((t) => t.locale === input.locale) ??
              i.product.translations.find((t) => t.locale === "en");
            return {
              productId: i.productId,
              variantId: i.variantId,
              nameSnapshot: tr?.name ?? i.product.nameZh,
              variantSnapshot: i.variant.optionValueEn,
              skuSnapshot: i.variant.sku,
              imageSeed: i.product.images[0]?.seed ?? "1",
              colorHex: i.product.colorHex,
              quantity: i.quantity,
              unitPriceMinor: i.unitPriceMinor,
              totalMinor: i.unitPriceMinor * i.quantity,
              costCny: i.product.costCny,
            };
          }),
        },
      },
    });

    // 占用库存
    for (const item of cart.items) {
      let remaining = item.quantity;
      const rows = item.variant.inventory
        .filter((i) => i.regionId === null || i.regionId === region.id)
        // 先扣本地海外仓，再扣国内直发仓
        .sort((a, b) => (a.regionId === region.id ? -1 : 1) - (b.regionId === region.id ? -1 : 1));
      for (const row of rows) {
        if (remaining <= 0) break;
        const usable = Math.max(0, row.quantity - row.reserved);
        const take = Math.min(usable, remaining);
        if (take > 0) {
          await tx.inventory.update({
            where: { id: row.id },
            data: { reserved: { increment: take } },
          });
          remaining -= take;
        }
      }
      if (remaining > 0) throw new CheckoutError("OUT_OF_STOCK", item.variant.sku);
    }

    if (couponValid) {
      await tx.coupon.update({
        where: { id: couponValid.id },
        data: { usedCount: { increment: 1 } },
      });
    }

    await tx.orderEvent.create({
      data: { orderId: created.id, type: "created", message: `订单创建（${paymentMethod.nameZh}）` },
    });

    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    await tx.cart.update({ where: { id: cart.id }, data: { couponCode: null } });

    return created;
  });

  // 创建支付单
  const gateway = getGateway(isCod ? "cod" : paymentMethod.provider);
  const creation = await gateway.create({
    orderId: order.id,
    orderNumber: order.number,
    provider: paymentMethod.provider,
    methodCode: paymentMethod.code,
    flow: paymentMethod.flow,
    amountMinor: order.totalMinor,
    currency: order.currency,
    decimals: order.decimals,
    regionCode: region.code,
    email: order.email,
    returnUrl: input.returnUrl.replace("{number}", order.number),
  });

  await prisma.payment.create({
    data: {
      orderId: order.id,
      provider: isCod ? "cod" : paymentMethod.provider,
      methodCode: paymentMethod.code,
      amountMinor: order.totalMinor,
      currency: order.currency,
      status: creation.status,
      externalId: creation.externalId,
      actionUrl: creation.actionUrl ?? null,
      qrPayload: creation.qrPayload ?? null,
      expiresAt: creation.expiresAt ?? null,
      raw: creation.raw ?? null,
    },
  });

  // COD 订单不需要线上支付，直接进入待发货
  if (isCod) {
    await prisma.order.update({
      where: { id: order.id },
      data: { status: "paid", paymentStatus: "unpaid" },
    });
    await prisma.orderEvent.create({
      data: { orderId: order.id, type: "paid", message: "货到付款订单，等待出库" },
    });
  }

  return { order, payment: creation, isCod };
}

export async function markOrderPaid(orderNumber: string, externalId?: string) {
  const order = await prisma.order.findUnique({ where: { number: orderNumber } });
  if (!order) return null;
  if (order.paymentStatus === "paid") return order;

  const [updated] = await prisma.$transaction([
    prisma.order.update({
      where: { id: order.id },
      data: { status: "paid", paymentStatus: "paid", paidAt: new Date() },
    }),
    prisma.payment.updateMany({
      where: { orderId: order.id, status: "pending" },
      data: { status: "succeeded", ...(externalId ? { externalId } : {}) },
    }),
    prisma.orderEvent.create({
      data: { orderId: order.id, type: "paid", message: "收到支付成功回调" },
    }),
  ]);

  // 销量统计
  const items = await prisma.orderItem.findMany({ where: { orderId: order.id } });
  await Promise.all(
    items.map((i) =>
      prisma.product.update({
        where: { id: i.productId },
        data: { soldCount: { increment: i.quantity } },
      }),
    ),
  );
  return updated;
}

/** 出库发货：扣减实际库存、生成运单与轨迹 */
export async function shipOrder(orderId: string, carrierCode: string, actor = "system") {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { include: { variant: { include: { inventory: true } } } }, region: true },
  });
  if (!order) throw new Error("ORDER_NOT_FOUND");

  const trackingNo = generateTrackingNo(carrierCode);

  await prisma.$transaction(async (tx) => {
    for (const item of order.items) {
      let remaining = item.quantity;
      const rows = item.variant.inventory.filter(
        (i) => i.regionId === null || i.regionId === order.regionId,
      );
      for (const row of rows) {
        if (remaining <= 0) break;
        const take = Math.min(row.reserved, remaining);
        if (take > 0) {
          await tx.inventory.update({
            where: { id: row.id },
            data: { reserved: { decrement: take }, quantity: { decrement: take } },
          });
          remaining -= take;
        }
      }
    }

    const shipment = await tx.shipment.create({
      data: {
        orderId: order.id,
        carrierCode,
        trackingNo,
        status: "in_transit",
        weightG: 0,
        shippedAt: new Date(),
      },
    });

    // 演示轨迹：真实环境由承运商 webhook 或轮询查询写入
    const steps = mockTrackingSteps(order.region.code as RegionCode).slice(0, 2);
    const base = Date.now();
    for (const s of steps) {
      await tx.shipmentEvent.create({
        data: {
          shipmentId: shipment.id,
          status: s.status,
          message: s.message,
          location: s.location,
          occurredAt: new Date(base - (2 - s.offsetHours / 24) * 3600_000),
        },
      });
    }

    await tx.order.update({
      where: { id: order.id },
      data: { status: "shipped", fulfillStatus: "shipped", shippedAt: new Date() },
    });
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        type: "shipped",
        actor,
        message: `已发货 · ${carrierCode.toUpperCase()} ${trackingNo}`,
      },
    });
  });

  return trackingNo;
}

export async function updateOrderStatus(
  orderId: string,
  status: string,
  actor = "system",
  message?: string,
) {
  const data: Prisma.OrderUpdateInput = { status };
  if (status === "delivered") {
    data.deliveredAt = new Date();
    data.fulfillStatus = "delivered";
  }
  if (status === "cancelled") data.cancelledAt = new Date();

  await prisma.order.update({ where: { id: orderId }, data });
  await prisma.orderEvent.create({
    data: { orderId, type: status, actor, message: message ?? `状态变更为 ${status}` },
  });
}

/** 取消订单并释放库存占用 */
export async function cancelOrder(orderId: string, actor = "system", reason = "") {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { include: { variant: { include: { inventory: true } } } } },
  });
  if (!order) throw new Error("ORDER_NOT_FOUND");
  if (order.status === "shipped" || order.status === "delivered") {
    throw new Error("ALREADY_SHIPPED");
  }

  await prisma.$transaction(async (tx) => {
    for (const item of order.items) {
      let remaining = item.quantity;
      for (const row of item.variant.inventory) {
        if (remaining <= 0) break;
        const give = Math.min(row.reserved, remaining);
        if (give > 0) {
          await tx.inventory.update({
            where: { id: row.id },
            data: { reserved: { decrement: give } },
          });
          remaining -= give;
        }
      }
    }
    await tx.order.update({
      where: { id: order.id },
      data: { status: "cancelled", cancelledAt: new Date() },
    });
    await tx.orderEvent.create({
      data: { orderId: order.id, type: "cancelled", actor, message: reason || "订单已取消" },
    });
  });
}

export async function refundOrder(orderId: string, amountMinor: number, actor = "system") {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { payments: true },
  });
  if (!order) throw new Error("ORDER_NOT_FOUND");

  const payment = order.payments.find((p) => p.status === "succeeded");
  if (payment) {
    const gateway = getGateway(payment.provider);
    await gateway.refund(payment.externalId ?? "", amountMinor);
  }

  const refunded = Math.min(order.totalMinor, order.refundedMinor + amountMinor);
  await prisma.order.update({
    where: { id: order.id },
    data: {
      refundedMinor: refunded,
      paymentStatus: refunded >= order.totalMinor ? "refunded" : "partially_refunded",
      status: refunded >= order.totalMinor ? "refunded" : order.status,
    },
  });
  await prisma.orderEvent.create({
    data: { orderId: order.id, type: "refunded", actor, message: `退款 ${amountMinor}` },
  });
}
