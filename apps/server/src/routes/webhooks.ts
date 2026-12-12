import type { FastifyInstance } from "fastify";
import { and, eq } from "drizzle-orm";
import type { AppContext } from "../app";
import { tips, webhookLog } from "../db/schema";
import { WebhookSignatureError, type WebhookEvent } from "../payments";
import { TipError } from "../tips/service";

/**
 * POST /api/webhooks/:provider/:creatorId — optional webhook from a creator's own gateway account.
 * Payments are also confirmed when checkout finishes (POST /api/tips/:id/verify) and by the reconcile job;
 * the webhook makes that instant even when the fan closes the tab, and is the only source of refunds/disputes.
 *
 * 1. verify signature over the RAW body with THAT creator's webhook secret   → 400 if bad
 * 2. dedupe on (provider, event id)        → 200 if already processed
 * 3. apply to the tip state machine        → 500 on transient errors so the gateway retries;
 *                                             business-rule violations (amount mismatch, unknown order)
 *                                             are permanent: logged for review, acked with 200.
 */
export async function webhookRoutes(app: FastifyInstance, ctx: AppContext) {
  // Keep the raw body: re-serialising parsed JSON would break the HMAC.
  app.addContentTypeParser("application/json", { parseAs: "string" }, (_req, body, done) => done(null, body));

  app.post<{ Params: { provider: string; creatorId: string }; Body: string }>(
    "/api/webhooks/:provider/:creatorId",
    // Generous (gateways burst on retries), but stops anyone hammering the signature check.
    { config: { rateLimit: { max: 600, timeWindow: "1 minute" } } },
    async (req, reply) => {
      const { creatorId } = req.params;
      if (!/^[0-9a-f-]{36}$/.test(creatorId)) return reply.code(404).send({ error: "Unknown webhook" });
      const conn = await ctx.connections.get(creatorId);
      if (!conn || conn.gateway.name !== req.params.provider) return reply.code(404).send({ error: "Unknown webhook" });

      let evt: WebhookEvent;
      try {
        evt = conn.gateway.verifyWebhook(conn.creds, req.body, req.headers);
      } catch (err) {
        if (err instanceof WebhookSignatureError) {
          req.log.warn({ ip: req.ip }, "webhook signature rejected");
          return reply.code(400).send({ error: "Invalid signature" });
        }
        req.log.warn({ err }, "unparseable webhook");
        return reply.code(400).send({ error: "Bad payload" });
      }

      void ctx.connections.markWebhookSeen(creatorId).catch(() => {});

      // The creator's gateway account also takes payments that aren't tips (their other sales). Those aren't
      // ours: acknowledge them without storing anything (their payloads hold other customers' details).
      const ref =
        evt.kind === "payment.captured" || evt.kind === "payment.failed"
          ? eq(tips.gatewayOrderId, evt.orderId)
          : evt.kind === "refund" || evt.kind === "dispute"
            ? eq(tips.gatewayPaymentId, evt.paymentId)
            : null;
      if (!ref) return { ok: true, ignored: true };
      const [own] = await ctx.db.select({ id: tips.id }).from(tips).where(and(eq(tips.creatorId, creatorId), ref));
      if (!own) return { ok: true, ignored: true };

      // Event ids are only unique per gateway account, so dedupe per creator.
      const provider = `${conn.gateway.name}:${creatorId}`;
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
            await ctx.tips.handlePaymentCaptured(creatorId, evt, "webhook");
            break;
          case "payment.failed":
            await ctx.tips.handlePaymentFailed(creatorId, evt.orderId, "webhook");
            break;
          case "refund":
            await ctx.tips.handleRefund(creatorId, evt.paymentId, "webhook");
            break;
          case "dispute":
            await ctx.tips.handleDispute(creatorId, evt.paymentId, "webhook");
            break;
        }
        await ctx.db
          .update(webhookLog)
          .set({ processedAt: new Date(), error: null })
          .where(and(eq(webhookLog.provider, provider), eq(webhookLog.eventId, evt.eventId)));
        return { ok: true };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (err instanceof TipError && err.statusCode === 404) {
          // The creator's account also takes payments that aren't tips (their other sales): not ours, ack quietly.
          await ctx.db
            .update(webhookLog)
            .set({ processedAt: new Date(), error: "not an ownStream tip" })
            .where(and(eq(webhookLog.provider, provider), eq(webhookLog.eventId, evt.eventId)));
          return { ok: true, ignored: true };
        }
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
    },
  );
}
