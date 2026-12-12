import { randomUUID } from "node:crypto";
import Fastify, { type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import websocket from "@fastify/websocket";
import { AuthService } from "./auth/auth";
import { createLoginCodeSender } from "./auth/email";
import { createTurnstileVerifier, type VerifyHuman } from "./auth/turnstile";
import type { Config } from "./config";
import { createDb, LOCKS, withAdvisoryLock, type Db, type Sql } from "./db/client";
import { reportError, type ReportError } from "./errors";
import { reconcileOnce } from "./jobs/reconcile";
import { ConnectionError, createGateways, PaymentConnections, SecretBox } from "./payments";
import { Bus } from "./realtime/bus";
import { RealtimeGateway } from "./realtime/gateway";
import { authRoutes, creatorRoutes } from "./routes/creator";
import { devRoutes } from "./routes/dev";
import { publicRoutes } from "./routes/public";
import { webhookRoutes } from "./routes/webhooks";
import { TipError, TipService } from "./tips/service";

export interface AppContext {
  config: Config;
  db: Db;
  sql: Sql;
  /** Creators' own gateway accounts (their Razorpay keys). */
  connections: PaymentConnections;
  bus: Bus;
  tips: TipService;
  auth: AuthService;
  realtime: RealtimeGateway;
  verifyHuman: VerifyHuman;
  reportError: ReportError;
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Overlay tokens are bearer secrets (they appear in /ws?token=… and /api/overlay/…): keep them out of logs. */
export const redactUrl = (url: string) => url.replace(/ovl_[A-Za-z0-9_-]+/g, "ovl_[redacted]");

export async function buildApp(
  config: Config,
  opts: { logger?: boolean; jobs?: boolean; verifyHuman?: VerifyHuman } = {},
) {
  const app: FastifyInstance = Fastify({
    logger:
      opts.logger === false
        ? false
        : {
            level: config.logLevel,
            // Secrets and personal data never reach the logs.
            redact: {
              paths: [
                "req.headers.cookie",
                "req.headers.authorization",
                'req.headers["x-razorpay-signature"]',
                'req.headers["x-mock-signature"]',
                'res.headers["set-cookie"]',
              ],
              censor: "[redacted]",
            },
            serializers: {
              req: (req: { method: string; url: string; ip?: string }) => ({ method: req.method, url: redactUrl(req.url), remoteAddress: req.ip }),
            },
          },
    // Exactly N trusted hops (Caddy in prod, the Next.js proxy in dev). `true` would let
    // anyone spoof X-Forwarded-For and dodge rate limits.
    trustProxy: (_address: string, hop: number) => hop < config.trustProxy,
    bodyLimit: 64 * 1024,
    requestIdHeader: false,
    genReqId: (req) => {
      const incoming = req.headers["x-request-id"];
      return typeof incoming === "string" && /^[\w-]{8,64}$/.test(incoming) ? incoming : randomUUID();
    },
  });

  const { db, sql } = createDb(config.databaseUrl, { ssl: config.databaseSsl, max: config.databasePoolMax });
  const connections = new PaymentConnections(db, createGateways(config), new SecretBox(config.paymentKeysSecret), config.apiUrl);
  const bus = new Bus();
  const tips = new TipService(db, connections, bus);
  const auth = new AuthService(db, {
    isProd: config.isProd,
    exposeCode: config.email.provider === "log",
    sendCode: createLoginCodeSender(config, app.log),
  });
  const realtime = new RealtimeGateway(db, tips, bus, app.log);
  const ctx: AppContext = {
    config,
    db,
    sql,
    connections,
    bus,
    tips,
    auth,
    realtime,
    verifyHuman: opts.verifyHuman ?? createTurnstileVerifier(config.turnstile?.secretKey ?? null),
    reportError,
  };

  await app.register(cookie);
  await app.register(rateLimit, { global: false });
  await app.register(websocket, {
    options: { maxPayload: 4 * 1024 },
    // On shutdown, close overlays with 1012 ("service restart") rather than the plugin's default
    // code-less close, so they know to reconnect promptly to the new process.
    preClose(this: FastifyInstance, done: () => void) {
      realtime.shutdown();
      for (const client of this.websocketServer.clients) client.close(1012, "server restarting");
      this.websocketServer.close(done);
    },
  });

  const allowedOrigins = new Set([new URL(config.webUrl).origin, new URL(config.apiUrl).origin]);
  app.addHook("onRequest", async (req, reply) => {
    // CSRF defence in depth (on top of SameSite=Lax cookies + JSON-only bodies): browsers always
    // send Origin on cross-site POST/PUT/DELETE, so a foreign Origin is rejected outright.
    // Webhooks are server-to-server and authenticated by signature instead.
    if (SAFE_METHODS.has(req.method) || req.url.startsWith("/api/webhooks/")) return;
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.has(origin)) {
      req.log.warn({ origin }, "blocked cross-origin request");
      return reply.code(403).send({ error: "Cross-origin request blocked" });
    }
  });

  app.addHook("onSend", async (req, reply, payload) => {
    reply.header("x-request-id", req.id);
    reply.header("x-content-type-options", "nosniff");
    reply.header("referrer-policy", "no-referrer");
    reply.header("x-frame-options", "DENY");
    if (req.url.startsWith("/api/")) reply.header("cache-control", "no-store");
    return payload;
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof TipError || err instanceof ConnectionError) {
      if (err.statusCode >= 500) {
        req.log.error({ err }, err.message);
        reportError((err as Error).cause ?? err, { route: req.routeOptions.url, reqId: req.id });
      }
      return reply.code(err.statusCode).send({ error: err.message });
    }
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status < 500) return reply.code(status).send({ error: (err as Error).message });
    req.log.error({ err }, "unhandled error");
    reportError(err, { route: req.routeOptions.url, reqId: req.id });
    return reply.code(500).send({ error: "Something went wrong", requestId: req.id });
  });

  // Liveness: the process is up. Readiness: it can actually serve (DB reachable).
  app.get("/health", async () => ({ ok: true }));
  app.get("/ready", async (_req, reply) => {
    try {
      await sql`select 1`;
      return { ok: true };
    } catch {
      return reply.code(503).send({ ok: false, error: "database unavailable" });
    }
  });

  app.get<{ Querystring: { token?: string } }>("/ws", { websocket: true }, (socket, req) => {
    void realtime.handleConnection(socket, req.query.token);
  });

  await app.register(async (scope) => webhookRoutes(scope, ctx));
  await app.register(async (scope) => publicRoutes(scope, ctx));
  await app.register(async (scope) => authRoutes(scope, ctx));
  await app.register(async (scope) => creatorRoutes(scope, ctx));
  // Simulated checkout: local dev, or an explicit public demo.
  if (config.mockPayments) await app.register(async (scope) => devRoutes(scope, ctx));

  // ── background jobs (advisory-locked: one runner even with several instances) ──
  const timers: NodeJS.Timeout[] = [];
  if (opts.jobs !== false) {
    const every = (ms: number, lock: number, name: string, fn: () => Promise<unknown>) => {
      let running = false;
      timers.push(
        setInterval(async () => {
          if (running) return;
          running = true;
          try {
            const res = await withAdvisoryLock(sql, lock, fn);
            if (res && typeof res === "object" && Object.values(res).some((v) => typeof v === "number" && v > 0)) {
              app.log.info(res, `${name} run`);
            }
          } catch (err) {
            app.log.error({ err }, `${name} failed`);
            reportError(err, { job: name });
          } finally {
            running = false;
          }
        }, ms),
      );
    };
    every(60_000, LOCKS.reconcile, "reconcile", () =>
      reconcileOnce({
        db,
        connections,
        tips,
        reconcileAfterMs: config.reconcileAfterMs,
        expireAfterMs: config.expireAfterMs,
        log: app.log,
      }),
    );
    every(60 * 60_000, LOCKS.cleanup, "cleanup", () => auth.purgeExpired());
  }

  app.addHook("onClose", async () => {
    for (const t of timers) clearInterval(t);
    await sql.end({ timeout: 5 });
  });

  return { app, ctx };
}
