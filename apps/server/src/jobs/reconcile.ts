import { asc, eq, and, lt } from "drizzle-orm";
import type { Db } from "../db/client";
import { tips } from "../db/schema";
import type { PaymentConnections, ResolvedConnection } from "../payments";
import type { TipService } from "../tips/service";

const GIVE_UP_AFTER_MS = 24 * 60 * 60_000;

/**
 * Safety net for when the browser never reported back (fan closed the tab) and no webhook arrived.
 * Asks each tip's creator's gateway account directly about tips that have been pending a while, and marks
 * them paid / failed / expired accordingly.
 */
export async function reconcileOnce(deps: {
  db: Db;
  connections: PaymentConnections;
  tips: TipService;
  reconcileAfterMs: number;
  expireAfterMs: number;
  log: { info: (o: object, m?: string) => void; error: (o: object, m?: string) => void };
}): Promise<{ checked: number; paid: number; failed: number; expired: number }> {
  const { db, log } = deps;
  const stats = { checked: 0, paid: 0, failed: 0, expired: 0 };
  const cutoff = new Date(Date.now() - deps.reconcileAfterMs);

  const stale = await db
    .select()
    .from(tips)
    .where(and(eq(tips.status, "pending_payment"), lt(tips.createdAt, cutoff)))
    .orderBy(asc(tips.createdAt))
    .limit(100);

  const conns = new Map<string, ResolvedConnection | null>();
  for (const tip of stale) {
    stats.checked++;
    const tooOld = Date.now() - tip.createdAt.getTime() > deps.expireAfterMs;
    try {
      if (!conns.has(tip.creatorId)) conns.set(tip.creatorId, await deps.connections.get(tip.creatorId));
      const conn = conns.get(tip.creatorId);
      // Creator disconnected (or switched accounts) since: this order can't be checked any more.
      const sameAccount = conn && conn.gateway.name === tip.gateway && conn.creds.keyId === tip.gatewayAccount;
      if (!sameAccount) {
        if (tooOld) {
          await deps.tips.expire(tip.creatorId, tip.id);
          stats.expired++;
        }
        continue;
      }

      const res = await conn.gateway.fetchOrderPayment(conn.creds, tip.gatewayOrderId);
      if (res.status === "paid") {
        await deps.tips.handlePaymentCaptured(tip.creatorId, { orderId: tip.gatewayOrderId, ...res }, "reconcile");
        stats.paid++;
        log.info({ tipId: tip.id }, "reconcile: recovered paid tip (checkout never reported back)");
      } else if (res.status === "failed") {
        await deps.tips.handlePaymentFailed(tip.creatorId, tip.gatewayOrderId, "reconcile");
        stats.failed++;
      } else if (tooOld) {
        await deps.tips.expire(tip.creatorId, tip.id);
        stats.expired++;
      }
    } catch (err) {
      log.error({ err, tipId: tip.id }, "reconcile failed for tip");
      // Keys revoked at the gateway, or the account is gone: stop retrying after a day so these tips
      // don't crowd newer ones out of the batch.
      if (Date.now() - tip.createdAt.getTime() > GIVE_UP_AFTER_MS) {
        await deps.tips.expire(tip.creatorId, tip.id).catch(() => {});
        stats.expired++;
      }
    }
  }
  return stats;
}
