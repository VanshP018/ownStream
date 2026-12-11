import type { FastifyInstance } from "fastify";
import { and, eq, isNull } from "drizzle-orm";
import { createTipSchema, handleSchema } from "@ownstream/shared";
import type { AppContext } from "../app";
import { creators, overlayTokens, payoutAccounts, tipPages, tips } from "../db/schema";

export async function publicRoutes(app: FastifyInstance, ctx: AppContext) {
  const { db } = ctx;

  // Tip page config
  app.get<{ Params: { handle: string } }>("/api/c/:handle", async (req, reply) => {
    const handle = handleSchema.safeParse(req.params.handle);
    if (!handle.success) return reply.code(404).send({ error: "Creator not found" });
    const [row] = await db
      .select({ creator: creators, page: tipPages, payout: payoutAccounts })
      .from(creators)
      .innerJoin(tipPages, eq(tipPages.creatorId, creators.id))
      .leftJoin(payoutAccounts, eq(payoutAccounts.creatorId, creators.id))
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
      acceptingTips: row.payout?.status === "active" && row.payout.provider === ctx.provider.name,
      // Served at runtime so the web image doesn't need a per-environment build.
      turnstileSiteKey: ctx.config.turnstile?.siteKey ?? null,
      demoMode: ctx.config.demoMode || ctx.provider.name === "mock",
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

  // Checkout success callback. The browser hands back Razorpay's signature; we check it, then confirm the
  // capture with Razorpay server-to-server so amount and currency come from the gateway, never the client.
  // Marking the tip paid goes through the same idempotent path as the webhook, so whichever arrives first
  // wins and the other is a no-op.
  app.post<{ Params: { id: string } }>(
    "/api/tips/:id/verify",
    { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } },
    async (req, reply) => {
      if (!/^[0-9a-f-]{36}$/.test(req.params.id)) return reply.code(404).send({ error: "Not found" });
      const b = (req.body ?? {}) as Record<string, unknown>;
      const orderId = b.razorpay_order_id;
      const paymentId = b.razorpay_payment_id;
      const signature = b.razorpay_signature;
      if (typeof orderId !== "string" || typeof paymentId !== "string" || typeof signature !== "string" || !orderId || !paymentId || !signature) {
        return reply.code(400).send({ error: "Missing payment details" });
      }
      const [tip] = await db.select({ orderId: tips.gatewayOrderId }).from(tips).where(eq(tips.id, req.params.id));
      if (!tip) return reply.code(404).send({ error: "Not found" });
      if (tip.orderId !== orderId || !ctx.provider.verifyCheckoutSignature(orderId, paymentId, signature)) {
        return reply.code(400).send({ error: "Payment could not be verified" });
      }

      let res;
      try {
        res = await ctx.provider.fetchOrderPayment(orderId);
      } catch (err) {
        req.log.error({ err, tipId: req.params.id }, "verify: gateway lookup failed");
        // Signature is good; the webhook or reconcile job will settle it. Let the status page wait.
        return reply.code(202).send({ verified: true, status: "pending" });
      }
      if (res.status !== "paid") return { verified: true, status: res.status };
      if (res.paymentId !== paymentId) return reply.code(400).send({ error: "Payment could not be verified" });
      await ctx.tips.handlePaymentCaptured({ orderId, ...res }, "checkout");
      return { verified: true, status: "paid" };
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
