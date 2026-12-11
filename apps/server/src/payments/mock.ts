import { nanoid } from "nanoid";
import { header, hmacSha256Hex, verifyHmacSha256 } from "./signature";
import {
  WebhookSignatureError,
  type BankDetails,
  type CreateOrderInput,
  type LinkedAccount,
  type LinkedAccountInput,
  type TransferSettlement,
  type CreatedOrder,
  type OrderPaymentStatus,
  type PaymentProvider,
  type WebhookEvent,
} from "./provider";

interface MockOrder {
  orderId: string;
  amountMinor: number;
  currency: string;
  state: OrderPaymentStatus;
}

/**
 * Dev-only provider that behaves like a real gateway: a hosted checkout page, then a
 * signed webhook sent over HTTP to our own webhook endpoint. This exercises exactly the
 * same verification + state machine path that Razorpay will use.
 */
export class MockProvider implements PaymentProvider {
  readonly name = "mock";
  private orders = new Map<string, MockOrder>();
  /** Released transfer ids. Mock transfers settle the moment they're released. */
  private released = new Set<string>();

  constructor(
    private opts: { webhookSecret: string; apiUrl: string; webUrl: string },
  ) {}

  async createOrder(input: CreateOrderInput): Promise<CreatedOrder> {
    const orderId = `mock_order_${nanoid(16)}`;
    this.orders.set(orderId, {
      orderId,
      amountMinor: input.amountMinor,
      currency: input.currency,
      state: { status: "pending" },
    });
    return { orderId, checkout: { kind: "redirect", url: `${this.opts.webUrl}/dev/checkout/${orderId}` } };
  }

  getOrder(orderId: string): MockOrder | undefined {
    return this.orders.get(orderId);
  }

  verifyWebhook(rawBody: string, headers: Record<string, string | string[] | undefined>): WebhookEvent {
    if (!verifyHmacSha256(this.opts.webhookSecret, rawBody, header(headers, "x-mock-signature"))) {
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

  /** The mock gateway pays through its own simulated webhook, never through a checkout modal. */
  verifyCheckoutSignature(): boolean {
    return false;
  }

  async fetchOrderPayment(orderId: string): Promise<OrderPaymentStatus> {
    return this.orders.get(orderId)?.state ?? { status: "pending" };
  }

  /**
   * Simulates the viewer completing (or failing) payment in their UPI app.
   * `deliverWebhook: false` simulates a lost webhook so reconciliation can be tested.
   */
  async simulatePayment(orderId: string, outcome: "success" | "fail", deliverWebhook = true): Promise<void> {
    const order = this.orders.get(orderId);
    if (!order) throw new Error("Unknown mock order");
    if (order.state.status !== "pending") return;

    const paymentId = `mock_pay_${nanoid(16)}`;
    order.state =
      outcome === "success"
        ? { status: "paid", paymentId, amountMinor: order.amountMinor, currency: order.currency }
        : { status: "failed" };
    if (!deliverWebhook) return;

    const body = JSON.stringify({
      id: `mock_evt_${nanoid(16)}`,
      event: outcome === "success" ? "payment.captured" : "payment.failed",
      payment: { id: paymentId, order_id: orderId, amount: order.amountMinor, currency: order.currency },
    });
    const res = await fetch(`${this.opts.apiUrl}/api/webhooks/mock`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-mock-signature": hmacSha256Hex(this.opts.webhookSecret, body) },
      body,
    });
    if (!res.ok) throw new Error(`Mock webhook delivery failed: ${res.status}`);
  }

  // ── payouts: in-memory stand-ins for Razorpay Route ──

  async createLinkedAccount(input: LinkedAccountInput): Promise<LinkedAccount> {
    return { accountId: `acc_mock_${input.referenceId.replace(/-/g, "").slice(0, 14)}`, productConfigId: "acc_prd_mock", bankStatus: "verified" };
  }

  async updateSettlementBank(_accountId: string, _productConfigId: string | null, _bank: BankDetails) {
    return "verified" as const;
  }

  async fetchPaymentTransferId(paymentId: string): Promise<string | null> {
    return `mock_trf_${paymentId}`;
  }

  async releaseTransfer(transferId: string): Promise<void> {
    this.released.add(transferId);
  }

  async fetchTransferSettlement(transferId: string): Promise<TransferSettlement> {
    return this.released.has(transferId) ? "settled" : "on_hold";
  }
}
