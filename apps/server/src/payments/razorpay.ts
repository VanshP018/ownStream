import { header, verifyHmacSha256 } from "./signature";
import {
  WebhookSignatureError,
  type CreateOrderInput,
  type CreatedOrder,
  type OrderPaymentStatus,
  type PaymentProvider,
  type WebhookEvent,
} from "./provider";

const API = "https://api.razorpay.com/v1";

interface RazorpayPaymentEntity {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
}

/**
 * Razorpay with Route (split payments). The creator's share is attached to the order as a
 * transfer to their linked account, so Razorpay settles it directly to the creator.
 *
 * Webhook setup (Razorpay Dashboard → Webhooks):
 *   URL:    {API_URL}/api/webhooks/razorpay
 *   Events: payment.captured, payment.failed, refund.processed, payment.dispute.created
 */
export class RazorpayProvider implements PaymentProvider {
  readonly name = "razorpay";

  constructor(
    private opts: { keyId: string; keySecret: string; webhookSecret: string; brandName: string; timeoutMs: number },
  ) {}

  private async api<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: {
        authorization: `Basic ${Buffer.from(`${this.opts.keyId}:${this.opts.keySecret}`).toString("base64")}`,
        "content-type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(this.opts.timeoutMs),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`Razorpay ${method} ${path} failed (${res.status}): ${text.slice(0, 300)}`);
    return JSON.parse(text) as T;
  }

  async createOrder(input: CreateOrderInput): Promise<CreatedOrder> {
    if (!input.payoutAccountId) {
      throw new Error("Creator has no Razorpay linked account; cannot route funds");
    }
    const order = await this.api<{ id: string }>("POST", "/orders", {
      amount: input.amountMinor,
      currency: input.currency,
      receipt: input.tipId, // uuid = 36 chars, Razorpay max is 40
      notes: { tip_id: input.tipId },
      transfers: [
        {
          account: input.payoutAccountId,
          amount: input.creatorShareMinor,
          currency: input.currency,
          on_hold: false,
        },
      ],
    });
    return {
      orderId: order.id,
      checkout: {
        kind: "razorpay",
        keyId: this.opts.keyId,
        orderId: order.id,
        amountMinor: input.amountMinor,
        currency: input.currency,
        name: this.opts.brandName,
        description: input.description,
        prefill: {
          name: input.supporterName || undefined,
          email: input.supporterEmail || undefined,
        },
      },
    };
  }

  verifyWebhook(rawBody: string, headers: Record<string, string | string[] | undefined>): WebhookEvent {
    if (!verifyHmacSha256(this.opts.webhookSecret, rawBody, header(headers, "x-razorpay-signature"))) {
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

  async fetchOrderPayment(orderId: string): Promise<OrderPaymentStatus> {
    const res = await this.api<{ items: RazorpayPaymentEntity[] }>("GET", `/orders/${orderId}/payments`);
    const captured = res.items.find((p) => p.status === "captured");
    if (captured) {
      return { status: "paid", paymentId: captured.id, amountMinor: captured.amount, currency: captured.currency };
    }
    if (res.items.length > 0 && res.items.every((p) => p.status === "failed")) return { status: "failed" };
    return { status: "pending" };
  }
}
