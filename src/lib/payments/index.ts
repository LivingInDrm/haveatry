import { buildEmvPayload, CURRENCY_NUMERIC } from "./emvco";

export type PaymentIntent = {
  orderId: string;
  orderNumber: string;
  provider: string;
  methodCode: string;
  flow: string;
  amountMinor: number;
  currency: string;
  decimals: number;
  regionCode: string;
  email: string;
  returnUrl: string;
};

export type PaymentCreation = {
  externalId: string;
  status: "pending" | "succeeded";
  actionUrl?: string;
  qrPayload?: string;
  expiresAt?: Date;
  raw?: string;
};

export interface PaymentGateway {
  readonly code: string;
  create(intent: PaymentIntent): Promise<PaymentCreation>;
  /** 解析 webhook，返回订单号与最终状态 */
  parseWebhook(body: string, headers: Record<string, string>): Promise<{
    orderNumber: string;
    externalId: string;
    status: "succeeded" | "failed";
  } | null>;
  refund(externalId: string, amountMinor: number): Promise<{ ok: boolean; message?: string }>;
}

const MERCHANT = {
  name: process.env.SITE_NAME || "NESTORA HOME",
  city: "Singapore",
  uen: process.env.PAYNOW_UEN || "202412345K",
  promptpay: process.env.PROMPTPAY_ID || "0812345678",
  qrisNmid: process.env.QRIS_NMID || "ID1024312345678",
};

function minorToDecimalString(amountMinor: number, decimals: number): string {
  if (decimals === 0) return String(Math.round(amountMinor));
  const s = Math.round(amountMinor).toString().padStart(decimals + 1, "0");
  return `${s.slice(0, -decimals)}.${s.slice(-decimals)}`;
}

/**
 * 内置演示网关：不依赖任何外部账号即可跑通「下单 → 收款码 → 支付成功」全流程。
 * 生产环境把 PAYMENT_PROVIDER 换成 stripe / airwallex 即可，订单侧代码无需改动。
 */
class MockGateway implements PaymentGateway {
  readonly code = "mock";

  async create(intent: PaymentIntent): Promise<PaymentCreation> {
    const externalId = `mock_${intent.orderNumber}_${Math.random().toString(36).slice(2, 10)}`;
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    if (intent.methodCode === "cod") {
      return { externalId, status: "pending", raw: JSON.stringify({ cod: true }) };
    }

    const scheme =
      intent.regionCode === "TH" ? "promptpay" : intent.regionCode === "ID" ? "qris" : "paynow";

    if (intent.flow === "qr") {
      const qrPayload = buildEmvPayload({
        merchantId:
          scheme === "promptpay"
            ? MERCHANT.promptpay
            : scheme === "qris"
              ? MERCHANT.qrisNmid
              : MERCHANT.uen,
        merchantName: MERCHANT.name,
        merchantCity: MERCHANT.city,
        countryCode: intent.regionCode,
        currencyNumeric: CURRENCY_NUMERIC[intent.currency] ?? "702",
        amount: minorToDecimalString(intent.amountMinor, intent.decimals),
        reference: intent.orderNumber,
        scheme,
      });
      return { externalId, status: "pending", qrPayload, expiresAt };
    }

    // redirect / card：演示模式直接回到订单页，由页面上的「模拟支付」按钮完成
    return { externalId, status: "pending", actionUrl: intent.returnUrl, expiresAt };
  }

  async parseWebhook(body: string) {
    try {
      const data = JSON.parse(body) as {
        orderNumber?: string;
        externalId?: string;
        status?: string;
      };
      if (!data.orderNumber) return null;
      return {
        orderNumber: data.orderNumber,
        externalId: data.externalId ?? "",
        status: data.status === "failed" ? ("failed" as const) : ("succeeded" as const),
      };
    } catch {
      return null;
    }
  }

  async refund() {
    return { ok: true };
  }
}

/**
 * Stripe：配置 STRIPE_SECRET_KEY 后自动启用。
 * 覆盖新马两地的卡组织与 GrabPay/PayNow(via Stripe) 等本地方式。
 */
class StripeGateway implements PaymentGateway {
  readonly code = "stripe";
  private key = process.env.STRIPE_SECRET_KEY ?? "";

  private async api(path: string, params: Record<string, string>) {
    const res = await fetch(`https://api.stripe.com/v1/${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.key}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams(params).toString(),
    });
    if (!res.ok) throw new Error(`Stripe ${path} failed: ${res.status} ${await res.text()}`);
    return (await res.json()) as Record<string, unknown>;
  }

  async create(intent: PaymentIntent): Promise<PaymentCreation> {
    const session = await this.api("checkout/sessions", {
      mode: "payment",
      "line_items[0][price_data][currency]": intent.currency.toLowerCase(),
      "line_items[0][price_data][product_data][name]": `Order ${intent.orderNumber}`,
      "line_items[0][price_data][unit_amount]": String(intent.amountMinor),
      "line_items[0][quantity]": "1",
      customer_email: intent.email,
      client_reference_id: intent.orderNumber,
      success_url: intent.returnUrl,
      cancel_url: intent.returnUrl,
    });
    return {
      externalId: String(session.id),
      status: "pending",
      actionUrl: String(session.url),
      raw: JSON.stringify(session),
    };
  }

  async parseWebhook(body: string) {
    // 生产请使用 stripe.webhooks.constructEvent 校验签名（需要 STRIPE_WEBHOOK_SECRET）
    const event = JSON.parse(body) as {
      type?: string;
      data?: { object?: { id?: string; client_reference_id?: string } };
    };
    const obj = event.data?.object;
    if (!obj?.client_reference_id) return null;
    if (event.type === "checkout.session.completed") {
      return {
        orderNumber: obj.client_reference_id,
        externalId: obj.id ?? "",
        status: "succeeded" as const,
      };
    }
    if (event.type === "checkout.session.async_payment_failed") {
      return {
        orderNumber: obj.client_reference_id,
        externalId: obj.id ?? "",
        status: "failed" as const,
      };
    }
    return null;
  }

  async refund(externalId: string, amountMinor: number) {
    try {
      await this.api("refunds", { payment_intent: externalId, amount: String(amountMinor) });
      return { ok: true };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  }
}

const gateways: Record<string, PaymentGateway> = {
  mock: new MockGateway(),
  stripe: new StripeGateway(),
};

export function getGateway(provider: string): PaymentGateway {
  if (provider === "stripe" && !process.env.STRIPE_SECRET_KEY) return gateways.mock;
  if (provider === "cod") return gateways.mock;
  return gateways[provider] ?? gateways.mock;
}

/** 当前是否运行在演示网关上（前台会显示「模拟支付」按钮） */
export function isDemoPayments(): boolean {
  return !process.env.STRIPE_SECRET_KEY && (process.env.PAYMENT_PROVIDER ?? "mock") === "mock";
}
