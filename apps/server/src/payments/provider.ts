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
  /** Park the creator share on hold at the gateway until the creator withdraws. */
  holdTransfer: boolean;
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

/** Settlement bank details for a creator. Sent to the gateway only; we keep the last 4 digits. */
export interface BankDetails {
  beneficiaryName: string;
  accountNumber: string;
  ifsc: string;
}

export interface LinkedAccountInput extends BankDetails {
  /** Stable, unique per creator (we use the creator id). Makes account creation idempotent. */
  referenceId: string;
  email: string;
  pan: string;
}

export interface LinkedAccount {
  accountId: string;
  productConfigId: string | null;
  /** Gateway's bank verification (penny drop) state. */
  bankStatus: "pending" | "verified" | "failed";
}

export type TransferSettlement = "on_hold" | "pending" | "settled";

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
  /**
   * Checks the signature Checkout hands the browser after a successful payment:
   * HMAC-SHA256(order_id + "|" + payment_id, key secret). Providers without a checkout modal return false.
   */
  verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean;

  // ── Payouts (Razorpay Route). OwnStream never holds funds: held transfers sit at the gateway. ──
  /** Creates the creator's linked account with their settlement bank. */
  createLinkedAccount(input: LinkedAccountInput): Promise<LinkedAccount>;
  /** Changes the settlement bank on an existing linked account. */
  updateSettlementBank(accountId: string, productConfigId: string | null, bank: BankDetails): Promise<LinkedAccount["bankStatus"]>;
  /** The transfer that carries the creator share of a captured payment, if any. */
  fetchPaymentTransferId(paymentId: string): Promise<string | null>;
  /** Releases a held transfer so the gateway pays it out on its next settlement. Idempotent. */
  releaseTransfer(transferId: string): Promise<void>;
  fetchTransferSettlement(transferId: string): Promise<TransferSettlement>;
}
