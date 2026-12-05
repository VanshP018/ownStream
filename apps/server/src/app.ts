import Fastify, { type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import websocket from "@fastify/websocket";
import { AuthService } from "./auth/auth";
import type { Config } from "./config";
import { createDb, type Db } from "./db/client";
import { startReconcileLoop } from "./jobs/reconcile";
import { createPaymentProvider, type PaymentProvider } from "./payments";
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
  provider: PaymentProvider;
  bus: Bus;
  tips: TipService;
  auth: AuthService;
  realtime: RealtimeGateway;
}

export async function buildApp(config: Config, opts: { logger?: boolean; reconcile?: boolean } = {}) {
  const app: FastifyInstance = Fastify({
    logger: opts.logger === false ? false : { level: config.isProd ? "info" : "debug" },
    // Requests arrive via the Next.js proxy; trust X-Forwarded-For so rate limits see the viewer's IP.
    trustProxy: true,
  });

  const { db, sql } = createDb(config.databaseUrl);
  const provider = createPaymentProvider(config);
  const bus = new Bus();
  const tips = new TipService(db, provider, bus, config.platformFeeBps);
  const auth = new AuthService(db, {
    isProd: config.isProd,
    // TODO(phase 2): send via an email provider (Resend / SES). Dev: printed to the server log.
    sendCode: async (email, code) => app.log.info({ email, code }, "login code"),
  });
  const realtime = new RealtimeGateway(db, tips, bus, app.log);
  const ctx: AppContext = { config, db, provider, bus, tips, auth, realtime };

  await app.register(cookie);
  await app.register(rateLimit, { global: false });
  await app.register(websocket);

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof TipError) return reply.code(err.statusCode).send({ error: err.message });
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status < 500) return reply.code(status).send({ error: (err as Error).message });
    req.log.error({ err }, "unhandled error");
    return reply.code(500).send({ error: "Something went wrong" });
  });

  app.get("/health", async () => ({ ok: true, provider: provider.name }));
  app.get<{ Querystring: { token?: string } }>("/ws", { websocket: true }, (socket, req) => {
    void realtime.handleConnection(socket, req.query.token);
  });

  await app.register(async (scope) => webhookRoutes(scope, ctx));
  await app.register(async (scope) => publicRoutes(scope, ctx));
  await app.register(async (scope) => authRoutes(scope, ctx));
  await app.register(async (scope) => creatorRoutes(scope, ctx));
  await app.register(async (scope) => devRoutes(scope, ctx));

  let stopReconcile: (() => void) | undefined;
  if (opts.reconcile !== false) {
    stopReconcile = startReconcileLoop({
      db,
      provider,
      tips,
      reconcileAfterMs: config.reconcileAfterMs,
      expireAfterMs: config.expireAfterMs,
      log: app.log,
    });
  }

  app.addHook("onClose", async () => {
    stopReconcile?.();
    await sql.end({ timeout: 5 });
  });

  return { app, ctx };
}
