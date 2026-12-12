import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { CredentialsError } from "./provider";
import { RazorpayGateway } from "./razorpay";

const rz = () => new RazorpayGateway({ timeoutMs: 5000 });
const creds = { keyId: "rzp_live_abc123XYZ", keySecret: "secret", webhookSecret: "wh" };

/** Captures every request the gateway makes and answers each with the next reply. */
function mockFetch(...replies: { status?: number; body: unknown }[]) {
  const calls: { url: string; method: string; body: any; headers: Record<string, string> }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, method: init.method!, body: init.body ? JSON.parse(String(init.body)) : undefined, headers: init.headers as Record<string, string> });
      const r = replies[Math.min(calls.length - 1, replies.length - 1)]!;
      return new Response(JSON.stringify(r.body), { status: r.status ?? 200 });
    }),
  );
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe("RazorpayGateway on the creator's own account", () => {
  it("creates the order with the creator's keys and opens checkout with their key id", async () => {
    const calls = mockFetch({ body: { id: "order_1" } });
    const res = await rz().createOrder(creds, {
      tipId: "t1",
      amountMinor: 10000,
      currency: "INR",
      creatorName: "Asha",
      description: "Tip for Asha",
      supporterName: "Rahul",
      supporterEmail: null,
    });
    const c = calls[0]!;
    expect(c.url).toBe("https://api.razorpay.com/v1/orders");
    expect(c.headers.authorization).toBe(`Basic ${Buffer.from("rzp_live_abc123XYZ:secret").toString("base64")}`);
    expect(c.body).toEqual({ amount: 10000, currency: "INR", receipt: "t1", notes: { tip_id: "t1", via: "ownstream" } });
    // No transfers / splits: the whole amount stays on the creator's account.
    expect(c.body.transfers).toBeUndefined();
    expect(res.checkout).toMatchObject({ kind: "razorpay", keyId: "rzp_live_abc123XYZ", orderId: "order_1", name: "Asha", prefill: { name: "Rahul" } });
  });

  it("checks keys and reports test vs live mode", async () => {
    mockFetch({ body: { items: [] } });
    expect(await rz().checkCredentials("rzp_test_abc123", "s")).toEqual({ mode: "test" });
    expect(await rz().checkCredentials("rzp_live_abc123", "s")).toEqual({ mode: "live" });
  });

  it("turns a 401 into a CredentialsError, but not an outage", async () => {
    mockFetch({ status: 401, body: { error: { description: "Authentication failed" } } });
    await expect(rz().checkCredentials("rzp_live_abc123", "wrong")).rejects.toBeInstanceOf(CredentialsError);
    mockFetch({ status: 503, body: {} });
    await expect(rz().checkCredentials("rzp_live_abc123", "s")).rejects.not.toBeInstanceOf(CredentialsError);
  });

  it("reports a captured payment as paid, with the gateway's amount", async () => {
    mockFetch({ body: { items: [{ id: "pay_f", order_id: "order_1", amount: 10000, currency: "INR", status: "failed" }, { id: "pay_1", order_id: "order_1", amount: 10000, currency: "INR", status: "captured" }] } });
    expect(await rz().fetchOrderPayment(creds, "order_1")).toEqual({ status: "paid", paymentId: "pay_1", amountMinor: 10000, currency: "INR" });
  });

  it("captures an authorized payment (accounts on manual capture)", async () => {
    const calls = mockFetch(
      { body: { items: [{ id: "pay_1", order_id: "order_1", amount: 10000, currency: "INR", status: "authorized" }] } },
      { body: { id: "pay_1", order_id: "order_1", amount: 10000, currency: "INR", status: "captured" } },
    );
    expect(await rz().fetchOrderPayment(creds, "order_1")).toMatchObject({ status: "paid", paymentId: "pay_1" });
    expect(calls[1]).toMatchObject({ method: "POST", url: "https://api.razorpay.com/v1/payments/pay_1/capture", body: { amount: 10000, currency: "INR" } });
  });

  it("is pending with no payments, failed when every attempt failed", async () => {
    mockFetch({ body: { items: [] } });
    expect(await rz().fetchOrderPayment(creds, "order_1")).toEqual({ status: "pending" });
    mockFetch({ body: { items: [{ id: "pay_f", order_id: "order_1", amount: 10000, currency: "INR", status: "failed" }] } });
    expect(await rz().fetchOrderPayment(creds, "order_1")).toEqual({ status: "failed" });
  });
});

describe("RazorpayGateway checkout signature", () => {
  // Razorpay's documented scheme: HMAC-SHA256(order_id + "|" + payment_id) keyed with the key secret.
  const sign = (o: string, p: string) => createHmac("sha256", "secret").update(`${o}|${p}`).digest("hex");
  const verify = (orderId: string, paymentId: string, signature: string) => rz().verifyCheckoutSignature(creds, { orderId, paymentId, signature });

  it("accepts the signature Razorpay produces", () => {
    expect(verify("order_1", "pay_1", sign("order_1", "pay_1"))).toBe(true);
  });

  it("rejects a signature for another payment, a tampered one, or garbage", () => {
    expect(verify("order_1", "pay_2", sign("order_1", "pay_1"))).toBe(false);
    expect(verify("order_1", "pay_1", sign("order_1", "pay_1").replace(/.$/, (c) => (c === "0" ? "1" : "0")))).toBe(false);
    expect(verify("order_1", "pay_1", "not-hex")).toBe(false);
  });
});

describe("RazorpayGateway webhooks", () => {
  const body = JSON.stringify({
    event: "payment.captured",
    created_at: 1,
    payload: { payment: { entity: { id: "pay_1", order_id: "order_1", amount: 10000, currency: "INR", status: "captured" } } },
  });
  const sig = (secret: string) => createHmac("sha256", secret).update(body).digest("hex");

  it("verifies with the creator's webhook secret", () => {
    const evt = rz().verifyWebhook(creds, body, { "x-razorpay-signature": sig("wh"), "x-razorpay-event-id": "evt_1" });
    expect(evt).toEqual({ kind: "payment.captured", eventId: "evt_1", orderId: "order_1", paymentId: "pay_1", amountMinor: 10000, currency: "INR" });
  });

  it("rejects a webhook signed with another creator's secret", () => {
    expect(() => rz().verifyWebhook(creds, body, { "x-razorpay-signature": sig("someone-else") })).toThrow(/signature/);
  });
});
