import type { FastifyInstance } from "fastify";
import { and, eq, isNull } from "drizzle-orm";
import { createTipSchema, handleSchema, verifyTipSchema } from "@ownstream/shared";
import type { AppContext } from "../app";
import { creators, overlayTokens, paymentConnections, tipPages, tips } from "../db/schema";

export async function publicRoutes(app: FastifyInstance, ctx: AppContext) {
  const { db } = ctx;

  // Tip page config
  app.get<{ Params: { handle: string } }>("/api/c/:handle", async (req, reply) => {
    const handle = handleSchema.safeParse(req.params.handle);
    if (!handle.success) return reply.code(404).send({ error: "Creator not found" });
    const [row] = await db
      .select({ creator: creators, page: tipPages, conn: { provider: paymentConnections.provider, mode: paymentConnections.mode } })
      .from(creators)
      .innerJoin(tipPages, eq(tipPages.creatorId, creators.id))
      .leftJoin(paymentConnections, eq(paymentConnections.creatorId, creators.id))
      .where(eq(creators.handle, handle.data));
    if (!row) return reply.code(404).send({ error: "Creator not found" });
    return {
      handle: row.creator.handle,
      displayName: row.creator.displayName || row.creator.handle,
      bio: row.creator.bio,
      minAmountMinor: row.page.minAmountMinor,
      presetAmountsMinor: row.page.presetAmountsMinor,
      currency: row.page.currency,
      messageMaxLen: row.page.messageMaxLen,
      allowAnonymous: row.page.allowAnonymous,
      mediaEnabled: row.page.mediaEnabled,
      mediaMinAmountMinor: row.page.mediaMinAmountMinor,
      acceptingTips: !!row.conn?.provider && !!ctx.connections.gateway(row.conn.provider),
      // Served at runtime so the web image doesn't need a per-environment build.
      turnstileSiteKey: ctx.config.turnstile?.siteKey ?? null,
      // Simulated or test-mode payments: the page says no real money moves.
      demoMode: ctx.config.demoMode || row.conn?.provider === "mock" || row.conn?.mode === "test",
    };
  });

  // Create tip + gateway order
  app.post<{ Params: { handle: string } }>(
    "/api/c/:handle/tips",
    { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } },
    async (req, reply) => {
      const handle = handleSchema.safeParse(req.params.handle);
      if (!handle.success) return reply.code(404).send({ error: "Creator not found" });
      const body = createTipSchema.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid input" });
      if (!(await ctx.verifyHuman(body.data.turnstileToken, req.ip))) {
        return reply.code(403).send({ error: "Couldn't verify you're human. Please refresh and try again." });
      }
      return ctx.tips.createTip(handle.data, body.data);
    },
  );

  // Checkout finished in the browser. The browser's word is not trusted: we check the gateway's signature,
  // then ask the creator's gateway account directly (server to server) whether this tip's order was paid,
  // so amount and currency come from the gateway. Marking the tip paid goes through the same idempotent path
  // as the webhook and the reconcile job, so whichever arrives first wins and the others are no-ops.
  // Paid → the alert goes to the creator's OBS overlay within a second or two.
  app.post<{ Params: { id: string } }>(
    "/api/tips/:id/verify",
    { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } },
    async (req, reply) => {
      if (!/^[0-9a-f-]{36}$/.test(req.params.id)) return reply.code(404).send({ error: "Not found" });
      const body = verifyTipSchema.safeParse(req.body ?? {});
      if (!body.success) return reply.code(400).send({ error: "Payment could not be verified" });
      const [tip] = await db
        .select({ creatorId: tips.creatorId, orderId: tips.gatewayOrderId, gateway: tips.gateway, account: tips.gatewayAccount })
        .from(tips)
        .where(eq(tips.id, req.params.id));
      if (!tip) return reply.code(404).send({ error: "Not found" });

      const conn = await ctx.connections.get(tip.creatorId);
      // The creator disconnected or switched accounts since: the reconcile job will expire it.
      if (!conn || conn.gateway.name !== tip.gateway || conn.creds.keyId !== tip.account) return reply.code(202).send({ status: "pending" });

      const sig = body.data;
      if (sig.paymentId && sig.signature) {
        const ok = conn.gateway.verifyCheckoutSignature(conn.creds, { orderId: tip.orderId, paymentId: sig.paymentId, signature: sig.signature });
        if (!ok) {
          req.log.warn({ tipId: req.params.id }, "verify: bad checkout signature");
          return reply.code(400).send({ error: "Payment could not be verified" });
        }
      }

      let res;
      try {
        res = await conn.gateway.fetchOrderPayment(conn.creds, tip.orderId);
      } catch (err) {
        req.log.error({ err, tipId: req.params.id }, "verify: gateway lookup failed");
        // The webhook or the reconcile job will settle it. Let the status page wait.
        return reply.code(202).send({ status: "pending" });
      }
      if (res.status !== "paid") return { status: res.status };
      await ctx.tips.handlePaymentCaptured(tip.creatorId, { orderId: tip.orderId, ...res }, "checkout");
      return { status: "paid" };
    },
  );

  // Viewer-facing status. Deliberately coarse: never reveals held/rejected (moderation is private).
  app.get<{ Params: { id: string } }>("/api/tips/:id/status", async (req, reply) => {
    if (!/^[0-9a-f-]{36}$/.test(req.params.id)) return reply.code(404).send({ error: "Not found" });
    const [row] = await db
      .select({ status: tips.status, amountMinor: tips.amountMinor, handle: creators.handle, displayName: creators.displayName })
      .from(tips)
      .innerJoin(creators, eq(creators.id, tips.creatorId))
      .where(eq(tips.id, req.params.id));
    if (!row) return reply.code(404).send({ error: "Not found" });
    const viewerStatus =
      row.status === "pending_payment"
        ? "pending"
        : row.status === "failed" || row.status === "expired"
          ? row.status
          : row.status === "shown"
            ? "shown"
            : row.status === "refunded"
              ? "refunded"
              : "received";
    return { status: viewerStatus, amountMinor: row.amountMinor, handle: row.handle, displayName: row.displayName || row.handle };
  });

  // Overlay widget info (QR code target etc.), authorised by the overlay token.
  app.get<{ Params: { token: string } }>("/api/overlay/:token", async (req, reply) => {
    const [row] = await db
      .select({ handle: creators.handle, displayName: creators.displayName })
      .from(overlayTokens)
      .innerJoin(creators, eq(creators.id, overlayTokens.creatorId))
      .where(and(eq(overlayTokens.token, req.params.token), isNull(overlayTokens.revokedAt)));
    if (!row || !row.handle) return reply.code(404).send({ error: "Invalid overlay URL" });
    return { handle: row.handle, displayName: row.displayName || row.handle, tipUrl: `${ctx.config.webUrl}/@${row.handle}` };
  });
}
