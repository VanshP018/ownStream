import { z } from "zod";

const bool = z
  .enum(["true", "false", "1", "0", ""])
  .optional()
  .transform((v) => v === "true" || v === "1");
const optionalStr = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined));

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).optional(),

  DATABASE_URL: z.string().url().default("postgres://ownstream:ownstream@localhost:5433/ownstream"),
  DATABASE_SSL: z.enum(["disable", "require"]).default("disable"),
  DATABASE_POOL_MAX: z.coerce.number().int().min(2).max(100).default(10), // ≥2: advisory-locked jobs hold one connection
  MIGRATE_ON_BOOT: z.enum(["true", "false"]).default("true"),

  WEB_URL: z.string().url().default("http://localhost:3000"),
  API_URL: z.string().url().default("http://localhost:4000"),
  /** Number of reverse-proxy hops in front of the API (Caddy = 1, dev Next.js proxy = 1). */
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
  TIMEZONE: z.string().default("Asia/Kolkata"),

  /**
   * Encrypts creators' gateway keys at rest: 32 random bytes, base64 (`openssl rand -base64 32`).
   * Required in production. Changing it makes every stored key unreadable (creators must reconnect).
   */
  PAYMENT_KEYS_SECRET: optionalStr,

  EMAIL_PROVIDER: z.enum(["log", "resend"]).default("log"),
  RESEND_API_KEY: optionalStr,
  EMAIL_FROM: optionalStr,

  TURNSTILE_SITE_KEY: optionalStr,
  TURNSTILE_SECRET_KEY: optionalStr,
  TURNSTILE_DISABLED: bool,

  /**
   * Public demo: creators can connect the simulated "mock" gateway, and login codes are written to the
   * server log only. Pages show a "demo" banner. Flip to false to go live.
   */
  DEMO_MODE: bool,

  SENTRY_DSN: optionalStr,
});

export class ConfigError extends Error {}

/**
 * Parses and validates the environment. In production it also refuses unsafe settings,
 * listing every problem at once so a deploy fails loudly at boot instead of mid-payment.
 */
export function loadConfig(env: Record<string, string | undefined> = process.env) {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
    throw new ConfigError(`Invalid environment:\n${lines.join("\n")}`);
  }
  const e = parsed.data;
  const isProd = e.NODE_ENV === "production";
  const problems: string[] = [];

  if (e.PAYMENT_KEYS_SECRET && Buffer.from(e.PAYMENT_KEYS_SECRET, "base64").length !== 32) {
    problems.push("PAYMENT_KEYS_SECRET must be 32 random bytes, base64-encoded (openssl rand -base64 32)");
  }
  if (e.EMAIL_PROVIDER === "resend" && (!e.RESEND_API_KEY || !e.EMAIL_FROM)) {
    problems.push("RESEND_API_KEY and EMAIL_FROM are required when EMAIL_PROVIDER=resend");
  }
  if (!!e.TURNSTILE_SITE_KEY !== !!e.TURNSTILE_SECRET_KEY) {
    problems.push("Set both TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY, or neither");
  }

  if (isProd) {
    if (!e.PAYMENT_KEYS_SECRET) {
      problems.push("PAYMENT_KEYS_SECRET is required in production (it encrypts creators' Razorpay keys)");
    }
    if (e.EMAIL_PROVIDER === "log" && !e.DEMO_MODE) {
      problems.push("EMAIL_PROVIDER=log is not allowed in production (login codes would never arrive) unless DEMO_MODE=true");
    }
    if (!e.WEB_URL.startsWith("https://")) problems.push("WEB_URL must be https in production");
    if (!e.API_URL.startsWith("https://")) problems.push("API_URL must be https in production");
    if (!e.TURNSTILE_SECRET_KEY && !e.TURNSTILE_DISABLED && !e.DEMO_MODE) {
      problems.push("TURNSTILE_SITE_KEY/TURNSTILE_SECRET_KEY are required in production (or set TURNSTILE_DISABLED=true deliberately)");
    }
  }
  if (problems.length) throw new ConfigError(`Unsafe or incomplete configuration:\n${problems.map((p) => `  - ${p}`).join("\n")}`);

  return {
    isProd,
    demoMode: e.DEMO_MODE,
    nodeEnv: e.NODE_ENV,
    port: e.PORT,
    logLevel: e.LOG_LEVEL ?? (isProd ? "info" : "debug"),
    databaseUrl: e.DATABASE_URL,
    databaseSsl: e.DATABASE_SSL === "require",
    databasePoolMax: e.DATABASE_POOL_MAX,
    migrateOnBoot: e.MIGRATE_ON_BOOT === "true",
    webUrl: e.WEB_URL.replace(/\/$/, ""),
    apiUrl: e.API_URL.replace(/\/$/, ""),
    trustProxy: e.TRUST_PROXY,
    timezone: e.TIMEZONE,
    /** Simulated "mock" gateway creators can connect to try things out. Never in production, except DEMO_MODE. */
    mockPayments: !isProd || e.DEMO_MODE,
    // Dev/test fallback only; production refuses to boot without a real key (checked above).
    paymentKeysSecret: e.PAYMENT_KEYS_SECRET ?? "ownstream-dev-only-payment-keys-secret",
    email:
      e.EMAIL_PROVIDER === "resend"
        ? ({ provider: "resend", apiKey: e.RESEND_API_KEY!, from: e.EMAIL_FROM! } as const)
        : ({ provider: "log" } as const),
    turnstile: e.TURNSTILE_SECRET_KEY && !e.TURNSTILE_DISABLED
      ? { siteKey: e.TURNSTILE_SITE_KEY!, secretKey: e.TURNSTILE_SECRET_KEY }
      : null,
    sentryDsn: e.SENTRY_DSN,
    /** Pending tips older than this are polled at the gateway by the reconciliation job. */
    reconcileAfterMs: 2 * 60_000,
    /** Pending tips older than this (and still unpaid at the gateway) become EXPIRED. */
    expireAfterMs: 30 * 60_000,
    gatewayTimeoutMs: 10_000,
  };
}

export type Config = ReturnType<typeof loadConfig>;
