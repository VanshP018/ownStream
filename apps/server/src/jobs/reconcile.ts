import { and, asc, eq, lt } from "drizzle-orm";
import type { Db } from "../db/client";
import { tips } from "../db/schema";
import type { PaymentProvider } from "../payments";
import type { TipService } from "../tips/service";

/**
 * Safety net for lost webhooks (plan.md §4 step 7). Asks the gateway directly about tips
 * that have been pending for a while; marks them paid / failed / expired accordingly.
 */
export async function reconcileOnce(deps: {
  db: Db;
  provider: PaymentProvider;
  tips: TipService;
  reconcileAfterMs: number;
  expireAfterMs: number;
  log: { info: (o: object, m?: string) => void; error: (o: object, m?: string) => void };
}): Promise<{ checked: number; paid: number; failed: number; expired: number }> {
  const { db, provider, log } = deps;
  const stats = { checked: 0, paid: 0, failed: 0, expired: 0 };
  const cutoff = new Date(Date.now() - deps.reconcileAfterMs);

  const stale = await db
    .select()
    .from(tips)
    .where(and(eq(tips.status, "pending_payment"), eq(tips.gateway, provider.name), lt(tips.createdAt, cutoff)))
    .orderBy(asc(tips.createdAt))
    .limit(100);

  for (const tip of stale) {
    stats.checked++;
    try {
      const res = await provider.fetchOrderPayment(tip.gatewayOrderId);
      if (res.status === "paid") {
        await deps.tips.handlePaymentCaptured({ orderId: tip.gatewayOrderId, ...res }, "reconcile");
        stats.paid++;
        log.info({ tipId: tip.id }, "reconcile: recovered paid tip (webhook was missed)");
      } else if (res.status === "failed") {
        await deps.tips.handlePaymentFailed(tip.gatewayOrderId, "reconcile");
        stats.failed++;
      } else if (Date.now() - tip.createdAt.getTime() > deps.expireAfterMs) {
        await deps.tips.expire(tip.id);
        stats.expired++;
      }
    } catch (err) {
      log.error({ err, tipId: tip.id }, "reconcile failed for tip");
    }
  }
  return stats;
}

export function startReconcileLoop(deps: Parameters<typeof reconcileOnce>[0], intervalMs = 60_000) {
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const s = await reconcileOnce(deps);
      if (s.checked) deps.log.info(s, "reconcile run");
    } finally {
      running = false;
    }
  }, intervalMs);
  return () => clearInterval(timer);
}
