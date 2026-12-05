import type { FastifyInstance } from "fastify";
import { and, eq } from "drizzle-orm";
import type { AppContext } from "../app";
import { webhookLog } from "../db/schema";
import { WebhookSignatureError, type WebhookEvent } from "../payments";
import { TipError } from "../tips/service";

/**
 * POST /api/webhooks/:provider — the only trusted signal that money moved (plan.md §4).
 *
 * 1. verify signature over the RAW body   → 400 if bad
 * 2. dedupe on (provider, event id)        → 200 if already processed
 * 3. apply to the tip state machine        → 500 on transient errors so the gateway retries;
 *                                             business-rule violations (amount mismatch, unknown order)
 *                                             are permanent: logged for review, acked with 200.
 */
export async function webhookRoutes(app: FastifyInstance, ctx: AppContext) {
  // Keep the raw body: re-serialising parsed JSON would break the HMAC.
  app.addContentTypeParser("application/json", { parseAs: "string" }, (_req, body, done) => done(null, body));

  app.post<{ Params: { provider: string }; Body: string }>("/api/webhooks/:provider", async (req, reply) => {
    if (req.params.provider !== ctx.provider.name) return reply.code(404).send({ error: "Unknown provider" });

    let evt: WebhookEvent;
    try {
      evt = ctx.provider.verifyWebhook(req.body, req.headers);
    } catch (err) {
      if (err instanceof WebhookSignatureError) {
        req.log.warn({ ip: req.ip }, "webhook signature rejected");
        return reply.code(400).send({ error: "Invalid signature" });
      }
      req.log.warn({ err }, "unparseable webhook");
      return reply.code(400).send({ error: "Bad payload" });
    }

    const provider = ctx.provider.name;
    const inserted = await ctx.db
      .insert(webhookLog)
      .values({ provider, eventId: evt.eventId, eventType: evt.kind, payload: JSON.parse(req.body) })
      .onConflictDoNothing()
      .returning({ id: webhookLog.id });
    if (inserted.length === 0) {
      const [prev] = await ctx.db
        .select({ processedAt: webhookLog.processedAt })
        .from(webhookLog)
        .where(and(eq(webhookLog.provider, provider), eq(webhookLog.eventId, evt.eventId)));
      if (prev?.processedAt) return { ok: true, duplicate: true };
      // Previous delivery failed mid-way: fall through and retry processing.
    }

    try {
      switch (evt.kind) {
        case "payment.captured":
          await ctx.tips.handlePaymentCaptured(evt, "webhook");
          break;
        case "payment.failed":
          await ctx.tips.handlePaymentFailed(evt.orderId, "webhook");
          break;
        case "refund":
          await ctx.tips.handleRefund(evt.paymentId, "webhook");
          break;
        case "dispute":
          await ctx.tips.handleDispute(evt.paymentId, "webhook");
          break;
        case "ignored":
          break;
      }
      await ctx.db
        .update(webhookLog)
        .set({ processedAt: new Date(), error: null })
        .where(and(eq(webhookLog.provider, provider), eq(webhookLog.eventId, evt.eventId)));
      return { ok: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const permanent = err instanceof TipError;
      req.log.error({ err, eventId: evt.eventId, permanent }, "webhook processing failed");
      ctx.reportError(err, { webhookEvent: evt.eventId, kind: evt.kind, permanent });
      await ctx.db
        .update(webhookLog)
        .set({ error: message, processedAt: permanent ? new Date() : null })
        .where(and(eq(webhookLog.provider, provider), eq(webhookLog.eventId, evt.eventId)));
      if (permanent) return { ok: false, error: "Rejected; flagged for review" };
      return reply.code(500).send({ error: "Processing failed" });
    }
  });
}
