/**
 * Payment gateway abstraction (plan.md §4). Every provider must:
 *  - create an order whose creator share is routed straight to the creator (OwnStream never holds funds)
 *  - verify webhook signatures, and refuse anything it can't verify
 *  - let the reconciliation job ask "was this order paid?" when a webhook goes missing
 */

export interface CreateOrderInput {
  tipId: string;
  amountMinor: number;
  currency: "INR";
  creatorShareMinor: number;
  /** Gateway account that receives the creator share (Razorpay Route acc_xxx). Null for mock. */
  payoutAccountId: string | null;
  description: string;
  supporterName: string;
  supporterEmail: string | null;
}

export type CheckoutInstruction =
  | { kind: "redirect"; url: string }
  | {
      kind: "razorpay";
      keyId: string;
      orderId: string;
      amountMinor: number;
      currency: string;
      name: string;
      description: string;
      prefill: { name?: string; email?: string };
    };

export interface CreatedOrder {
  orderId: string;
  checkout: CheckoutInstruction;
}

export type WebhookEvent =
  | { kind: "payment.captured"; eventId: string; orderId: string; paymentId: string; amountMinor: number; currency: string }
  | { kind: "payment.failed"; eventId: string; orderId: string; paymentId: string }
  | { kind: "refund"; eventId: string; paymentId: string }
  | { kind: "dispute"; eventId: string; paymentId: string }
  | { kind: "ignored"; eventId: string; type: string };

export type OrderPaymentStatus =
  | { status: "paid"; paymentId: string; amountMinor: number; currency: string }
  | { status: "pending" }
  | { status: "failed" };

export class WebhookSignatureError extends Error {
  constructor(message = "Invalid webhook signature") {
    super(message);
  }
}

export interface PaymentProvider {
  readonly name: string;
  createOrder(input: CreateOrderInput): Promise<CreatedOrder>;
  /** Throws WebhookSignatureError if the signature doesn't match. rawBody must be the exact bytes received. */
  verifyWebhook(rawBody: string, headers: Record<string, string | string[] | undefined>): WebhookEvent;
  fetchOrderPayment(orderId: string): Promise<OrderPaymentStatus>;
}
