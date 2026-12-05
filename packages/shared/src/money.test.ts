import { describe, expect, it } from "vitest";
import { formatMoney, splitAmount, toMinor } from "./money";
import { canTransition } from "./status";

describe("money", () => {
  it("converts major to minor without float drift", () => {
    expect(toMinor("100")).toBe(10000);
    expect(toMinor(0.1 + 0.2)).toBe(30);
    expect(toMinor("19.99")).toBe(1999);
    expect(toMinor("10.005")).toBeNull();
    expect(toMinor("-5")).toBeNull();
    expect(toMinor("abc")).toBeNull();
  });

  it("splits fee rounding down in creator's favour", () => {
    expect(splitAmount(10000, 300)).toEqual({ feeMinor: 300, creatorMinor: 9700 });
    expect(splitAmount(999, 300)).toEqual({ feeMinor: 29, creatorMinor: 970 });
    expect(splitAmount(5000, 0)).toEqual({ feeMinor: 0, creatorMinor: 5000 });
    expect(() => splitAmount(10.5, 300)).toThrow();
  });

  it("formats INR", () => {
    expect(formatMoney(10000)).toBe("₹100");
    expect(formatMoney(1234550)).toBe("₹12,345.50");
  });
});

describe("tip state machine", () => {
  it("allows the happy path", () => {
    expect(canTransition("pending_payment", "paid")).toBe(true);
    expect(canTransition("paid", "queued")).toBe(true);
    expect(canTransition("queued", "shown")).toBe(true);
  });
  it("blocks showing unpaid tips", () => {
    expect(canTransition("pending_payment", "queued")).toBe(false);
    expect(canTransition("pending_payment", "shown")).toBe(false);
    expect(canTransition("expired", "queued")).toBe(false);
  });
  it("lets late webhooks rescue expired tips", () => {
    expect(canTransition("expired", "paid")).toBe(true);
  });
});
