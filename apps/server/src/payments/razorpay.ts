import { header, verifyHmacSha256 } from "./signature";
import {
  CredentialsError,
  WebhookSignatureError,
  type CreateOrderInput,
  type CreatedOrder,
  type GatewayCredentials,
  type OrderPaymentStatus,
  type PaymentGateway,
  type WebhookEvent,
} from "./provider";

const API = "https://api.razorpay.com/v1";

interface RazorpayPaymentEntity {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string; // created | authorized | captured | refunded | failed
}

class RazorpayApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const razorpayMode = (keyId: string): "test" | "live" => (keyId.startsWith("rzp_live_") ? "live" : "test");

/**
 * Razorpay, on the creator's own account. Fans pay the creator directly; Razorpay settles to the creator's
 * bank. OwnStream only uses the creator's keys to create orders and to check whether they were paid.
 *
 * Optional webhook (creator's Razorpay Dashboard → Account & Settings → Webhooks):
 *   URL:    {API_URL}/api/webhooks/razorpay/{creatorId}   (shown on the dashboard's Payments page)
 *   Secret: the webhook secret shown there
 *   Events: payment.captured, payment.failed, refund.processed, payment.dispute.created
 */
export class RazorpayGateway implements PaymentGateway {
  readonly name = "razorpay" as const;

  constructor(private opts: { timeoutMs: number }) {}

  private async api<T>(creds: Pick<GatewayCredentials, "keyId" | "keySecret">, method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: {
        authorization: `Basic ${Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString("base64")}`,
        "content-type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(this.opts.timeoutMs),
    });
    const text = await res.text();
    if (!res.ok) throw new RazorpayApiError(res.status, `Razorpay ${method} ${path} failed (${res.status}): ${text.slice(0, 300)}`);
    return JSON.parse(text) as T;
  }

  async checkCredentials(keyId: string, keySecret: string) {
    try {
      // Cheapest authenticated read. 401 = wrong or revoked keys.
      await this.api({ keyId, keySecret }, "GET", "/orders?count=1");
    } catch (err) {
      if (err instanceof RazorpayApiError && (err.status === 401 || err.status === 403)) {
        throw new CredentialsError("Razorpay didn't accept these keys. Check the Key ID and Key Secret and try again.");
      }
      throw err;
    }
    return { mode: razorpayMode(keyId) };
  }

  async createOrder(creds: GatewayCredentials, input: CreateOrderInput): Promise<CreatedOrder> {
    const order = await this.api<{ id: string }>(creds, "POST", "/orders", {
      amount: input.amountMinor,
      currency: input.currency,
      receipt: input.tipId, // uuid = 36 chars, Razorpay max is 40
      notes: { tip_id: input.tipId, via: "ownstream" },
    });
    return {
      orderId: order.id,
      checkout: {
        kind: "razorpay",
        keyId: creds.keyId,
        orderId: order.id,
        amountMinor: input.amountMinor,
        currency: input.currency,
        name: input.creatorName,
        description: input.description,
        prefill: {
          name: input.supporterName && input.supporterName !== "Anonymous" ? input.supporterName : undefined,
          email: input.supporterEmail || undefined,
        },
      },
    };
  }

  async fetchOrderPayment(creds: GatewayCredentials, orderId: string): Promise<OrderPaymentStatus> {
    const res = await this.api<{ items: RazorpayPaymentEntity[] }>(creds, "GET", `/orders/${encodeURIComponent(orderId)}/payments`);
    let captured = res.items.find((p) => p.status === "captured" || p.status === "refunded");
    if (!captured) {
      // Accounts set to manual capture leave payments "authorized"; Razorpay refunds those automatically
      // after a while. The tip was accepted, so capture it.
      const authorized = res.items.find((p) => p.status === "authorized");
      if (authorized) {
        captured = await this.api<RazorpayPaymentEntity>(creds, "POST", `/payments/${encodeURIComponent(authorized.id)}/capture`, {
          amount: authorized.amount,
          currency: authorized.currency,
        });
      }
    }
    if (captured) {
      return { status: "paid", paymentId: captured.id, amountMinor: captured.amount, currency: captured.currency };
    }
    if (res.items.length > 0 && res.items.every((p) => p.status === "failed")) return { status: "failed" };
    return { status: "pending" };
  }

  // Razorpay's documented scheme: HMAC-SHA256(order_id + "|" + payment_id) keyed with the key secret.
  verifyCheckoutSignature(creds: GatewayCredentials, p: { orderId: string; paymentId: string; signature: string }): boolean {
    return verifyHmacSha256(creds.keySecret, `${p.orderId}|${p.paymentId}`, p.signature);
  }

  verifyWebhook(creds: GatewayCredentials, rawBody: string, headers: Record<string, string | string[] | undefined>): WebhookEvent {
    if (!verifyHmacSha256(creds.webhookSecret, rawBody, header(headers, "x-razorpay-signature"))) {
      throw new WebhookSignatureError();
    }
    const body = JSON.parse(rawBody) as {
      event: string;
      created_at: number;
      payload: {
        payment?: { entity: RazorpayPaymentEntity };
        refund?: { entity: { payment_id: string } };
        dispute?: { entity: { payment_id: string } };
      };
    };
    // Razorpay sends a unique id per event in this header; fall back to a derived id.
    const eventId =
      header(headers, "x-razorpay-event-id") ??
      `${body.event}:${body.payload.payment?.entity.id ?? body.payload.refund?.entity.payment_id ?? ""}:${body.created_at}`;
    const payment = body.payload.payment?.entity;

    switch (body.event) {
      case "payment.captured":
        if (!payment) break;
        return {
          kind: "payment.captured",
          eventId,
          orderId: payment.order_id,
          paymentId: payment.id,
          amountMinor: payment.amount,
          currency: payment.currency,
        };
      case "payment.failed":
        if (!payment) break;
        return { kind: "payment.failed", eventId, orderId: payment.order_id, paymentId: payment.id };
      case "refund.processed": {
        const pid = body.payload.refund?.entity.payment_id;
        if (pid) return { kind: "refund", eventId, paymentId: pid };
        break;
      }
      case "payment.dispute.created": {
        const pid = body.payload.dispute?.entity.payment_id ?? payment?.id;
        if (pid) return { kind: "dispute", eventId, paymentId: pid };
        break;
      }
    }
    return { kind: "ignored", eventId, type: body.event };
  }
}
