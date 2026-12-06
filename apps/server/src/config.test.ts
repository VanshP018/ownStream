import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig } from "./config";

const prodBase = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://u:p@db:5432/ownstream",
  WEB_URL: "https://ownstream.in",
  API_URL: "https://ownstream.in",
  PAYMENT_PROVIDER: "razorpay",
  RAZORPAY_KEY_ID: "rzp_live_x",
  RAZORPAY_KEY_SECRET: "secret",
  RAZORPAY_WEBHOOK_SECRET: "whsec",
  EMAIL_PROVIDER: "resend",
  RESEND_API_KEY: "re_x",
  EMAIL_FROM: "OwnStream <login@ownstream.in>",
  TURNSTILE_SITE_KEY: "0x4AAA",
  TURNSTILE_SECRET_KEY: "0x4BBB",
};

describe("loadConfig", () => {
  it("has working dev defaults with an empty env", () => {
    const c = loadConfig({});
    expect(c.provider).toBe("mock");
    expect(c.isProd).toBe(false);
    expect(c.turnstile).toBeNull();
  });

  it("accepts a complete production config", () => {
    const c = loadConfig(prodBase);
    expect(c.isProd).toBe(true);
    expect(c.razorpay?.keyId).toBe("rzp_live_x");
    expect(c.turnstile?.siteKey).toBe("0x4AAA");
  });

  it("refuses the mock provider, log email and http URLs in production, listing every problem", () => {
    let err: unknown;
    try {
      loadConfig({ ...prodBase, PAYMENT_PROVIDER: "mock", EMAIL_PROVIDER: "log", WEB_URL: "http://x.in" });
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(ConfigError);
    const msg = (err as Error).message;
    expect(msg).toContain("PAYMENT_PROVIDER=mock");
    expect(msg).toContain("EMAIL_PROVIDER=log");
    expect(msg).toContain("WEB_URL must be https");
  });

  it("requires Razorpay secrets when Razorpay is selected", () => {
    expect(() => loadConfig({ ...prodBase, RAZORPAY_WEBHOOK_SECRET: "" })).toThrow(/RAZORPAY_WEBHOOK_SECRET/);
  });

  it("requires Turnstile in production unless explicitly disabled", () => {
    const noTs = { ...prodBase, TURNSTILE_SITE_KEY: "", TURNSTILE_SECRET_KEY: "" };
    expect(() => loadConfig(noTs)).toThrow(/TURNSTILE/);
    expect(loadConfig({ ...noTs, TURNSTILE_DISABLED: "true" }).turnstile).toBeNull();
  });

  it("demo mode allows simulated payments and log-only login codes in production", () => {
    const demo = {
      ...prodBase,
      DEMO_MODE: "true",
      PAYMENT_PROVIDER: "mock",
      EMAIL_PROVIDER: "log",
      TURNSTILE_SITE_KEY: "",
      TURNSTILE_SECRET_KEY: "",
      MOCK_WEBHOOK_SECRET: "a".repeat(40),
    };
    const c = loadConfig(demo);
    expect(c.demoMode).toBe(true);
    expect(c.provider).toBe("mock");
    expect(() => loadConfig({ ...demo, MOCK_WEBHOOK_SECRET: "dev-mock-webhook-secret" })).toThrow(/MOCK_WEBHOOK_SECRET/);
    expect(() => loadConfig({ ...demo, DEMO_MODE: "false" })).toThrow(/PAYMENT_PROVIDER=mock/);
  });

  it("rejects malformed values", () => {
    expect(() => loadConfig({ PORT: "abc" })).toThrow(/PORT/);
    expect(() => loadConfig({ PAYMENT_PROVIDER: "stripe" })).toThrow(/PAYMENT_PROVIDER/);
  });
});
