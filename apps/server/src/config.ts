function env(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === "") throw new Error(`Missing env var ${name}`);
  return v;
}

export type ProviderName = "mock" | "razorpay";

export function loadConfig() {
  const provider = env("PAYMENT_PROVIDER", "mock") as ProviderName;
  if (provider !== "mock" && provider !== "razorpay") throw new Error(`Unknown PAYMENT_PROVIDER ${provider}`);
  const isProd = process.env.NODE_ENV === "production";
  if (isProd && provider === "mock") throw new Error("The mock payment provider must never run in production");

  return {
    isProd,
    port: Number(env("PORT", "4000")),
    databaseUrl: env("DATABASE_URL", "postgres://ownstream:ownstream@localhost:5433/ownstream"),
    webUrl: env("WEB_URL", "http://localhost:3000"),
    apiUrl: env("API_URL", "http://localhost:4000"),
    platformFeeBps: Number(env("PLATFORM_FEE_BPS", "300")),
    provider,
    mockWebhookSecret: env("MOCK_WEBHOOK_SECRET", "dev-mock-webhook-secret"),
    razorpay:
      provider === "razorpay"
        ? {
            keyId: env("RAZORPAY_KEY_ID"),
            keySecret: env("RAZORPAY_KEY_SECRET"),
            webhookSecret: env("RAZORPAY_WEBHOOK_SECRET"),
          }
        : null,
    /** Pending tips older than this are polled at the gateway by the reconciliation job. */
    reconcileAfterMs: 2 * 60_000,
    /** Pending tips older than this (and still unpaid at the gateway) become EXPIRED. */
    expireAfterMs: 30 * 60_000,
  };
}

export type Config = ReturnType<typeof loadConfig>;
