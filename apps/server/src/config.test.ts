import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig } from "./config";

const prodBase = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://u:p@db:5432/ownstream",
  WEB_URL: "https://ownstream.in",
  API_URL: "https://ownstream.in",
  PAYMENT_KEYS_SECRET: Buffer.alloc(32, 7).toString("base64"),
  EMAIL_PROVIDER: "resend",
  RESEND_API_KEY: "re_x",
  EMAIL_FROM: "OwnStream <login@ownstream.in>",
  TURNSTILE_SITE_KEY: "0x4AAA",
  TURNSTILE_SECRET_KEY: "0x4BBB",
};

describe("loadConfig", () => {
  it("has working dev defaults with an empty env", () => {
    const c = loadConfig({});
    expect(c.mockPayments).toBe(true);
    expect(c.isProd).toBe(false);
    expect(c.turnstile).toBeNull();
  });

  it("accepts a complete production config, without simulated payments", () => {
    const c = loadConfig(prodBase);
    expect(c.isProd).toBe(true);
    expect(c.mockPayments).toBe(false);
    expect(c.paymentKeysSecret).toBe(prodBase.PAYMENT_KEYS_SECRET);
    expect(c.turnstile?.siteKey).toBe("0x4AAA");
  });

  it("refuses a missing key-encryption secret, log email and http URLs in production, listing every problem", () => {
    let err: unknown;
    try {
      loadConfig({ ...prodBase, PAYMENT_KEYS_SECRET: "", EMAIL_PROVIDER: "log", WEB_URL: "http://x.in" });
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(ConfigError);
    const msg = (err as Error).message;
    expect(msg).toContain("PAYMENT_KEYS_SECRET is required");
    expect(msg).toContain("EMAIL_PROVIDER=log");
    expect(msg).toContain("WEB_URL must be https");
  });

  it("requires the key-encryption secret to be exactly 32 bytes", () => {
    expect(() => loadConfig({ ...prodBase, PAYMENT_KEYS_SECRET: "too-short" })).toThrow(/32 random bytes/);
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
      EMAIL_PROVIDER: "log",
      TURNSTILE_SITE_KEY: "",
      TURNSTILE_SECRET_KEY: "",
    };
    const c = loadConfig(demo);
    expect(c.demoMode).toBe(true);
    expect(c.mockPayments).toBe(true);
    expect(() => loadConfig({ ...demo, DEMO_MODE: "false" })).toThrow(/EMAIL_PROVIDER=log/);
  });

  it("rejects malformed values", () => {
    expect(() => loadConfig({ PORT: "abc" })).toThrow(/PORT/);
    expect(() => loadConfig({ EMAIL_PROVIDER: "smtp" })).toThrow(/EMAIL_PROVIDER/);
  });
});
