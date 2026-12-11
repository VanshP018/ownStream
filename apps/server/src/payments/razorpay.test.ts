import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { RazorpayProvider } from "./razorpay";

const rz = () => new RazorpayProvider({ keyId: "rzp_test_x", keySecret: "secret", webhookSecret: "wh", brandName: "OwnStream", timeoutMs: 5000 });

/** Captures every request the provider makes and answers with `reply`. */
function mockFetch(reply: unknown) {
  const calls: { url: string; method: string; body: any; headers: Record<string, string> }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, method: init.method!, body: init.body ? JSON.parse(String(init.body)) : undefined, headers: init.headers as Record<string, string> });
      return new Response(JSON.stringify(reply), { status: 200 });
    }),
  );
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe("RazorpayProvider payouts (Route)", () => {
  it("routes the creator share on hold when asked", async () => {
    const calls = mockFetch({ id: "order_1" });
    await rz().createOrder({
      tipId: "t1",
      amountMinor: 10000,
      currency: "INR",
      creatorShareMinor: 9700,
      payoutAccountId: "acc_123",
      holdTransfer: true,
      description: "Tip",
      supporterName: "Rahul",
      supporterEmail: null,
    });
    expect(calls[0]!.body.transfers).toEqual([{ account: "acc_123", amount: 9700, currency: "INR", on_hold: true }]);
  });

  it("creates the linked account + bank in one v2 call, idempotently", async () => {
    const calls = mockFetch({
      id: "acc_new",
      product_config: { id: "acc_prd_1", active_configuration: { settlement_accounts: [{ verification_status: "pending" }] } },
    });
    const res = await rz().createLinkedAccount({
      referenceId: "creator-uuid",
      email: "c@example.com",
      pan: "ABCPE1234F",
      beneficiaryName: "Test Creator",
      accountNumber: "50100123454821",
      ifsc: "HDFC0001234",
    });
    expect(res).toEqual({ accountId: "acc_new", productConfigId: "acc_prd_1", bankStatus: "pending" });
    const c = calls[0]!;
    expect(c.method).toBe("POST");
    expect(c.url).toBe("https://api.razorpay.com/v2/accounts");
    expect(c.headers["Idempotency-Key"]).toMatch(/^acc-creator-uuid-[0-9a-f]{16}$/);
    expect(c.body).toMatchObject({ type: "route", tnc_accepted: true, reference_id: "creator-uuid", business_type: "individual" });
    expect(c.body.settlement_accounts).toEqual([
      {
        method: "bank_account",
        bank_account: {
          account_number: "50100123454821",
          beneficiary_name: "Test Creator",
          code_type: "ifsc",
          code: "HDFC0001234",
          currency: "INR",
          is_default: true,
        },
      },
    ]);
  });

  it("releases a held transfer with PATCH on_hold=false", async () => {
    const calls = mockFetch({ id: "trf_1", on_hold: false });
    await rz().releaseTransfer("trf_1");
    expect(calls[0]).toMatchObject({ method: "PATCH", url: "https://api.razorpay.com/v1/transfers/trf_1", body: { on_hold: false } });
  });

  it("reads settlement status from the transfer", async () => {
    mockFetch({ settlement_status: "settled", on_hold: false });
    expect(await rz().fetchTransferSettlement("trf_1")).toBe("settled");
    mockFetch({ settlement_status: "on_hold", on_hold: true });
    expect(await rz().fetchTransferSettlement("trf_1")).toBe("on_hold");
  });
});

describe("RazorpayProvider checkout signature", () => {
  // Razorpay's documented scheme: HMAC-SHA256(order_id + "|" + payment_id) keyed with the key secret.
  const sign = (o: string, p: string) => createHmac("sha256", "secret").update(`${o}|${p}`).digest("hex");

  it("accepts the signature Razorpay produces", () => {
    expect(rz().verifyCheckoutSignature("order_1", "pay_1", sign("order_1", "pay_1"))).toBe(true);
  });

  it("rejects a signature for another payment, a tampered one, or garbage", () => {
    expect(rz().verifyCheckoutSignature("order_1", "pay_2", sign("order_1", "pay_1"))).toBe(false);
    expect(rz().verifyCheckoutSignature("order_1", "pay_1", sign("order_1", "pay_1").replace(/.$/, "0"))).toBe(false);
    expect(rz().verifyCheckoutSignature("order_1", "pay_1", "not-hex")).toBe(false);
  });
});
