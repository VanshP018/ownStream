import { randomUUID } from "node:crypto";
import { and, asc, eq, gt, sql } from "drizzle-orm";
import { canTransition, type CreateTipInput, type TipStatus } from "@ownstream/shared";
import type { Db } from "../db/client";
import {
  alertEvents,
  alertSettings,
  creators,
  moderationSettings,
  tipPages,
  tips,
  type Tip,
} from "../db/schema";
import { moderate, needsReview } from "../moderation/filter";
import type { CheckoutInstruction, PaymentConnections } from "../payments";
import type { Bus } from "../realtime/bus";

export class TipError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    cause?: unknown,
  ) {
    super(message, { cause });
  }
}

/** Unpaid tips one creator can have open in a 10-minute window (a big stream gets nowhere near this). */
const MAX_PENDING_PER_CREATOR = 150;

type Actor = "webhook" | "checkout" | "reconcile" | "overlay" | "creator" | "system";
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export class TipService {
  constructor(
    private db: Db,
    private connections: PaymentConnections,
    private bus: Bus,
  ) {}

  // ───────────────────────── viewer: create tip + gateway order ─────────────────────────

  async createTip(handle: string, input: CreateTipInput): Promise<{ tipId: string; checkout: CheckoutInstruction }> {
    const [row] = await this.db
      .select({ creator: creators, page: tipPages })
      .from(creators)
      .innerJoin(tipPages, eq(tipPages.creatorId, creators.id))
      .where(eq(creators.handle, handle));
    if (!row) throw new TipError(404, "Creator not found");
    const { creator, page } = row;

    // Fans pay the creator directly, on the creator's own gateway account.
    const conn = await this.connections.get(creator.id);
    if (!conn) throw new TipError(409, "This creator is still setting up payments");

    // Every tip creates a real order on the creator's gateway account. Cap unpaid ones per creator so a
    // bot spread across many IPs (each under the per-IP limit) can't flood their account with junk orders.
    const [{ pending }] = (await this.db
      .select({ pending: sql<number>`count(*)::int` })
      .from(tips)
      .where(
        and(eq(tips.creatorId, creator.id), eq(tips.status, "pending_payment"), gt(tips.createdAt, new Date(Date.now() - 10 * 60_000))),
      )) as [{ pending: number }];
    if (pending >= MAX_PENDING_PER_CREATOR) {
      throw new TipError(429, "This creator is getting a lot of tips right now. Please try again in a few minutes.");
    }
    if (input.amountMinor < page.minAmountMinor) {
      throw new TipError(400, `Minimum tip is ${page.minAmountMinor / 100}`);
    }
    if (input.message.length > page.messageMaxLen) {
      throw new TipError(400, `Message can be at most ${page.messageMaxLen} characters`);
    }
    if (!input.name && !page.allowAnonymous) throw new TipError(400, "Please enter your name");
    if (input.media) {
      if (!page.mediaEnabled) throw new TipError(400, "This creator has turned off stickers and GIFs");
      if (input.amountMinor < page.mediaMinAmountMinor) {
        throw new TipError(400, `Stickers and GIFs need a tip of at least ${page.mediaMinAmountMinor / 100}`);
      }
    }

    const tipId = randomUUID();
    const supporterName = input.name || "Anonymous";
    const creatorName = creator.displayName || creator.handle || "Creator";

    const order = await conn.gateway
      .createOrder(conn.creds, {
        tipId,
        amountMinor: input.amountMinor,
        currency: "INR",
        creatorName,
        description: `Tip for ${creatorName}`,
        supporterName,
        supporterEmail: input.email || null,
      })
      .catch((err: unknown) => {
        // Gateway down / timed out: a clear, retryable error instead of a hung or 500 request.
        throw new TipError(502, "Payment provider is unavailable right now. Please try again in a minute.", err);
      });

    await this.db.insert(tips).values({
      id: tipId,
      creatorId: creator.id,
      amountMinor: input.amountMinor,
      currency: "INR",
      // The whole tip goes to the creator's own account; OwnStream charges creators a subscription instead.
      platformFeeMinor: 0,
      supporterName,
      rawMessage: input.message,
      message: input.message, // moderated version is written once payment is verified
      media: input.media ?? null,
      supporterEmail: input.email || null,
      source: input.source ?? null,
      status: "pending_payment",
      gateway: conn.gateway.name,
      gatewayAccount: conn.creds.keyId,
      gatewayOrderId: order.orderId,
    });

    return { tipId, checkout: order.checkout };
  }

  // ───────────────────────── payment events (webhook / reconcile) ─────────────────────────

  /**
   * The ONLY path that marks a tip as paid. Idempotent: replays are no-ops.
   * Verifies amount + currency against what we stored, never what the client said.
   * `creatorId` is the account the event came from: an event only ever touches that creator's tips, so one
   * creator's (validly signed) webhook can't mark another creator's tip paid.
   */
  async handlePaymentCaptured(
    creatorId: string,
    evt: { orderId: string; paymentId: string; amountMinor: number; currency: string },
    actor: Actor,
  ): Promise<{ outcome: "paid" | "duplicate"; status: TipStatus }> {
    const result = await this.db.transaction(async (tx) => {
      const tip = await this.lockByOrder(tx, evt.orderId);
      if (!tip || tip.creatorId !== creatorId) throw new TipError(404, `No tip for order ${evt.orderId}`);

      if (tip.gatewayPaymentId) {
        if (tip.gatewayPaymentId !== evt.paymentId) {
          // A second successful payment on the same order: should be impossible with gateway
          // orders, but never silently drop money. Surface it loudly.
          throw new TipError(409, `Order ${evt.orderId} already paid by ${tip.gatewayPaymentId}, got ${evt.paymentId}`);
        }
        return { outcome: "duplicate" as const, status: tip.status, creatorId: tip.creatorId };
      }
      if (evt.amountMinor !== tip.amountMinor || evt.currency !== tip.currency) {
        throw new TipError(
          422,
          `Amount mismatch for tip ${tip.id}: expected ${tip.amountMinor} ${tip.currency}, got ${evt.amountMinor} ${evt.currency}`,
        );
      }
      if (!canTransition(tip.status, "paid")) {
        throw new TipError(409, `Tip ${tip.id} cannot go ${tip.status} → paid`);
      }

      await tx
        .update(tips)
        .set({ status: "paid", gatewayPaymentId: evt.paymentId, paidAt: new Date() })
        .where(eq(tips.id, tip.id));
      await tx.insert(alertEvents).values({ tipId: tip.id, event: "paid", actor });

      const next = await this.moderateAndRoute(tx, { ...tip, status: "paid" });
      return { outcome: "paid" as const, status: next, creatorId: tip.creatorId, tipId: tip.id };
    });

    if (result.outcome === "paid") {
      // → realtime gateway → the creator's OBS browser source plays the alert.
      this.bus.emit("tip.changed", { creatorId: result.creatorId, tipId: result.tipId!, status: result.status });
      if (result.status === "queued") this.bus.emit("queue.changed", { creatorId: result.creatorId });
    }
    return { outcome: result.outcome, status: result.status };
  }

  /** Runs moderation on a freshly-paid tip and moves it to queued / held / skipped. */
  private async moderateAndRoute(tx: Tx, tip: Tip): Promise<TipStatus> {
    const [rules] = await tx.select().from(moderationSettings).where(eq(moderationSettings.creatorId, tip.creatorId));
    const [alerts] = await tx.select().from(alertSettings).where(eq(alertSettings.creatorId, tip.creatorId));

    const mod = moderate(
      { name: tip.supporterName, message: tip.rawMessage },
      rules ?? { profanityFilter: true, stripLinks: true, blockedWords: [] },
    );
    const mode = rules?.mode ?? "hold_flagged";

    let next: TipStatus;
    if (alerts && tip.amountMinor < alerts.minAlertAmountMinor) next = "skipped";
    else if (mode === "hold_all" || (mode === "hold_flagged" && needsReview(mod.flags))) next = "held";
    else next = "queued";

    await tx
      .update(tips)
      .set({
        supporterName: mod.name || "Anonymous",
        message: mod.message,
        moderationFlags: mod.flags,
        status: next,
        queuedAt: next === "queued" ? new Date() : null,
      })
      .where(eq(tips.id, tip.id));
    await tx.insert(alertEvents).values({ tipId: tip.id, event: next, actor: "system" });
    return next;
  }

  async handlePaymentFailed(creatorId: string, orderId: string, actor: Actor): Promise<void> {
    await this.transitionWhere(creatorId, { orderId }, "failed", actor);
  }

  async handleRefund(creatorId: string, paymentId: string, actor: Actor): Promise<void> {
    await this.transitionWhere(creatorId, { paymentId }, "refunded", actor);
  }

  async handleDispute(creatorId: string, paymentId: string, actor: Actor): Promise<void> {
    await this.transitionWhere(creatorId, { paymentId }, "disputed", actor);
  }

  async expire(creatorId: string, tipId: string): Promise<void> {
    await this.transitionWhere(creatorId, { tipId }, "expired", "reconcile");
  }

  // ───────────────────────── creator moderation actions ─────────────────────────

  async approve(creatorId: string, tipId: string) {
    return this.creatorAction(creatorId, tipId, ["held", "rejected"], "queued", "approved");
  }

  async reject(creatorId: string, tipId: string) {
    return this.creatorAction(creatorId, tipId, ["held"], "rejected", "rejected");
  }

  async replay(creatorId: string, tipId: string) {
    return this.creatorAction(creatorId, tipId, ["shown", "skipped"], "queued", "replayed");
  }

  private async creatorAction(creatorId: string, tipId: string, from: TipStatus[], to: TipStatus, event: string) {
    await this.db.transaction(async (tx) => {
      const [t] = await tx.select().from(tips).where(and(eq(tips.id, tipId), eq(tips.creatorId, creatorId))).for("update");
      if (!t) throw new TipError(404, "Tip not found");
      if (!from.includes(t.status) || !canTransition(t.status, to)) {
        throw new TipError(409, `Can't ${event.replace(/d$/, "")} a tip that is ${t.status}`);
      }
      await tx
        .update(tips)
        .set({ status: to, ...(to === "queued" ? { queuedAt: new Date(), shownAt: null } : {}) })
        .where(eq(tips.id, t.id));
      await tx.insert(alertEvents).values({ tipId: t.id, event, actor: "creator" });
    });
    this.bus.emit("tip.changed", { creatorId, tipId, status: to });
    if (to === "queued") this.bus.emit("queue.changed", { creatorId });
  }

  // ───────────────────────── alert queue (used by the realtime gateway) ─────────────────────────

  /** Oldest queued tip for a creator (FIFO by time it entered the queue). */
  async nextQueued(creatorId: string): Promise<Tip | undefined> {
    const [t] = await this.db
      .select()
      .from(tips)
      .where(and(eq(tips.creatorId, creatorId), eq(tips.status, "queued")))
      .orderBy(asc(tips.queuedAt))
      .limit(1);
    return t;
  }

  async markDisplayed(creatorId: string, tipId: string, state: "shown" | "skipped"): Promise<void> {
    const changed = await this.db.transaction(async (tx) => {
      const [t] = await tx.select().from(tips).where(and(eq(tips.id, tipId), eq(tips.creatorId, creatorId))).for("update");
      if (!t || t.status !== "queued") return false; // already acked by another overlay instance
      await tx
        .update(tips)
        .set({ status: state, shownAt: state === "shown" ? new Date() : null })
        .where(eq(tips.id, tipId));
      await tx.insert(alertEvents).values({ tipId, event: state, actor: "overlay" });
      return true;
    });
    if (changed) this.bus.emit("tip.changed", { creatorId, tipId, status: state });
  }

  // ───────────────────────── helpers ─────────────────────────

  private async lockByOrder(tx: Tx, orderId: string): Promise<Tip | undefined> {
    const [t] = await tx.select().from(tips).where(eq(tips.gatewayOrderId, orderId)).for("update");
    return t;
  }

  /** Transition if allowed; otherwise no-op (webhooks can arrive out of order or twice). */
  private async transitionWhere(
    creatorId: string,
    where: { orderId?: string; paymentId?: string; tipId?: string },
    to: TipStatus,
    actor: Actor,
  ): Promise<boolean> {
    const cond = and(
      eq(tips.creatorId, creatorId),
      where.orderId
        ? eq(tips.gatewayOrderId, where.orderId)
        : where.paymentId
          ? eq(tips.gatewayPaymentId, where.paymentId)
          : eq(tips.id, where.tipId!),
    );
    const res = await this.db.transaction(async (tx) => {
      const [t] = await tx.select().from(tips).where(cond).for("update");
      if (!t || !canTransition(t.status, to)) return null;
      await tx.update(tips).set({ status: to }).where(eq(tips.id, t.id));
      await tx.insert(alertEvents).values({ tipId: t.id, event: to, actor });
      return t;
    });
    if (res) this.bus.emit("tip.changed", { creatorId: res.creatorId, tipId: res.id, status: to });
    return res !== null;
  }
}
