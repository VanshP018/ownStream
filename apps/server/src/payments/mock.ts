import { nanoid } from "nanoid";
import { header, hmacSha256Hex, verifyHmacSha256 } from "./signature";
import {
  WebhookSignatureError,
  type CreateOrderInput,
  type CreatedOrder,
  type GatewayCredentials,
  type OrderPaymentStatus,
  type PaymentGateway,
  type WebhookEvent,
} from "./provider";

interface MockOrder {
  orderId: string;
  amountMinor: number;
  currency: string;
  state: OrderPaymentStatus;
}

export const MOCK_KEY_ID = "mock_key";

/**
 * Dev / demo gateway that behaves like a real one: a hosted checkout page, then a webhook signed with the
 * creator's webhook secret, sent over HTTP to their webhook URL. That exercises exactly the same
 * verification + state machine path the real gateway uses. Never available in production (except DEMO_MODE).
 */
export class MockGateway implements PaymentGateway {
  readonly name = "mock" as const;
  private orders = new Map<string, MockOrder>();

  constructor(private opts: { apiUrl: string; webUrl: string }) {}

  async checkCredentials() {
    return { mode: "test" as const };
  }

  async createOrder(_creds: GatewayCredentials, input: CreateOrderInput): Promise<CreatedOrder> {
    const orderId = `mock_order_${nanoid(16)}`;
    this.orders.set(orderId, { orderId, amountMinor: input.amountMinor, currency: input.currency, state: { status: "pending" } });
    return { orderId, checkout: { kind: "redirect", url: `${this.opts.webUrl}/dev/checkout/${orderId}` } };
  }

  getOrder(orderId: string): MockOrder | undefined {
    return this.orders.get(orderId);
  }

  async fetchOrderPayment(_creds: GatewayCredentials, orderId: string): Promise<OrderPaymentStatus> {
    return this.orders.get(orderId)?.state ?? { status: "pending" };
  }

  verifyCheckoutSignature(creds: GatewayCredentials, p: { orderId: string; paymentId: string; signature: string }): boolean {
    return verifyHmacSha256(creds.keySecret, `${p.orderId}|${p.paymentId}`, p.signature);
  }

  verifyWebhook(creds: GatewayCredentials, rawBody: string, headers: Record<string, string | string[] | undefined>): WebhookEvent {
    if (!verifyHmacSha256(creds.webhookSecret, rawBody, header(headers, "x-mock-signature"))) {
      throw new WebhookSignatureError();
    }
    const body = JSON.parse(rawBody) as {
      id: string;
      event: string;
      payment: { id: string; order_id: string; amount: number; currency: string };
    };
    switch (body.event) {
      case "payment.captured":
        return {
          kind: "payment.captured",
          eventId: body.id,
          orderId: body.payment.order_id,
          paymentId: body.payment.id,
          amountMinor: body.payment.amount,
          currency: body.payment.currency,
        };
      case "payment.failed":
        return { kind: "payment.failed", eventId: body.id, orderId: body.payment.order_id, paymentId: body.payment.id };
      default:
        return { kind: "ignored", eventId: body.id, type: body.event };
    }
  }

  /**
   * Simulates the viewer completing (or failing) payment in their UPI app.
   * `deliverWebhook: false` simulates a lost webhook so reconciliation can be tested.
   */
  async simulatePayment(
    orderId: string,
    outcome: "success" | "fail",
    webhook: { creatorId: string; webhookSecret: string } | null,
  ): Promise<void> {
    const order = this.orders.get(orderId);
    if (!order) throw new Error("Unknown mock order");
    if (order.state.status !== "pending") return;

    const paymentId = `mock_pay_${nanoid(16)}`;
    order.state =
      outcome === "success"
        ? { status: "paid", paymentId, amountMinor: order.amountMinor, currency: order.currency }
        : { status: "failed" };
    if (!webhook) return;

    const body = JSON.stringify({
      id: `mock_evt_${nanoid(16)}`,
      event: outcome === "success" ? "payment.captured" : "payment.failed",
      payment: { id: paymentId, order_id: orderId, amount: order.amountMinor, currency: order.currency },
    });
    const res = await fetch(`${this.opts.apiUrl}/api/webhooks/mock/${webhook.creatorId}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-mock-signature": hmacSha256Hex(webhook.webhookSecret, body) },
      body,
    });
    if (!res.ok) throw new Error(`Mock webhook delivery failed: ${res.status}`);
  }
}
