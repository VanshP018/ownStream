import { header, verifyHmacSha256 } from "./signature";
import { createHash } from "node:crypto";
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

const API = "https://api.razorpay.com/v1";
const API_V2 = "https://api.razorpay.com/v2";

interface LinkedAccountEntity {
  id: string;
  product_config?: {
    id?: string;
    active_configuration?: { settlement_accounts?: { verification_status?: string }[] };
  };
}

const bankStatus = (s: string | undefined): LinkedAccount["bankStatus"] =>
  s === "verified" ? "verified" : s === "failed" ? "failed" : "pending";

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

  private async api<T>(
    method: "GET" | "POST" | "PATCH",
    path: string,
    body?: unknown,
    opts: { base?: string; headers?: Record<string, string> } = {},
  ): Promise<T> {
    const res = await fetch(`${opts.base ?? API}${path}`, {
      method,
      headers: {
        authorization: `Basic ${Buffer.from(`${this.opts.keyId}:${this.opts.keySecret}`).toString("base64")}`,
        "content-type": "application/json",
        ...opts.headers,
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
          on_hold: input.holdTransfer,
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

  verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
    return verifyHmacSha256(this.opts.keySecret, `${orderId}|${paymentId}`, signature);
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

  // ───────────────────────── payouts (Route) ─────────────────────────
  // Endpoints per Razorpay's Route API docs (linked account composite create, settlement hold).
  // Not yet exercised against a live Razorpay account; run the full flow in test mode before launch.

  /** One call creates the linked account, its Route product config and the settlement bank. */
  async createLinkedAccount(input: LinkedAccountInput): Promise<LinkedAccount> {
    const fingerprint = createHash("sha256").update(`${input.accountNumber}|${input.ifsc}`).digest("hex").slice(0, 16);
    const acc = await this.api<LinkedAccountEntity>(
      "POST",
      "/accounts",
      {
        type: "route",
        tnc_accepted: true,
        reference_id: input.referenceId,
        email: input.email,
        legal_business_name: input.beneficiaryName,
        business_type: "individual",
        stakeholder: { name: input.beneficiaryName, email: input.email, kyc: { pan: input.pan } },
        settlement_accounts: [
          {
            method: "bank_account",
            bank_account: {
              account_number: input.accountNumber,
              beneficiary_name: input.beneficiaryName,
              code_type: "ifsc",
              code: input.ifsc,
              currency: "INR",
              is_default: true,
            },
          },
        ],
      },
      { base: API_V2, headers: { "Idempotency-Key": `acc-${input.referenceId}-${fingerprint}` } },
    );
    return {
      accountId: acc.id,
      productConfigId: acc.product_config?.id ?? null,
      bankStatus: bankStatus(acc.product_config?.active_configuration?.settlement_accounts?.[0]?.verification_status),
    };
  }

  async updateSettlementBank(accountId: string, productConfigId: string | null, bank: BankDetails) {
    if (!productConfigId) throw new Error("Linked account has no Route product configuration id");
    await this.api(
      "PATCH",
      `/accounts/${accountId}/products/${productConfigId}`,
      {
        settlements: { account_number: bank.accountNumber, ifsc_code: bank.ifsc, beneficiary_name: bank.beneficiaryName },
        tnc_accepted: true,
      },
      { base: API_V2 },
    );
    return "pending" as const; // re-verified by Razorpay (penny drop)
  }

  async fetchPaymentTransferId(paymentId: string): Promise<string | null> {
    const res = await this.api<{ items: { id: string }[] }>("GET", `/payments/${paymentId}/transfers`);
    return res.items[0]?.id ?? null;
  }

  async releaseTransfer(transferId: string): Promise<void> {
    await this.api("PATCH", `/transfers/${transferId}`, { on_hold: false });
  }

  async fetchTransferSettlement(transferId: string): Promise<TransferSettlement> {
    const t = await this.api<{ settlement_status?: string; on_hold?: boolean }>("GET", `/transfers/${transferId}`);
    if (t.settlement_status === "settled") return "settled";
    if (t.on_hold || t.settlement_status === "on_hold") return "on_hold";
    return "pending";
  }
}
