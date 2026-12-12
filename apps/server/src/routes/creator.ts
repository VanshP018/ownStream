import type { FastifyInstance } from "fastify";
import { and, desc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import {
  alertSettingsSchema,
  connectPaymentsSchema,
  handleSchema,
  moderationSettingsSchema,
  requestCodeSchema,
  tipPageSettingsSchema,
  TIP_STATUSES,
  verifyCodeSchema,
} from "@ownstream/shared";
import { creatorAnalytics } from "../analytics/service";
import type { AppContext } from "../app";
import { newOverlayToken, SESSION_COOKIE, TooManyCodesError } from "../auth/auth";
import {
  alertSettings,
  creators,
  moderationSettings,
  overlayTokens,
  tipPages,
  tips,
} from "../db/schema";

const PAID_STATUSES = ["paid", "held", "queued", "shown", "skipped", "rejected"] as const;

export async function authRoutes(app: FastifyInstance, ctx: AppContext) {
  app.post("/api/auth/request-code", { config: { rateLimit: { max: 5, timeWindow: "1 minute" } } }, async (req, reply) => {
    const body = requestCodeSchema.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "Enter a valid email" });
    try {
      return await ctx.auth.requestCode(body.data.email);
    } catch (err) {
      if (err instanceof TooManyCodesError) return reply.code(429).send({ error: err.message });
      req.log.error({ err }, "login code delivery failed");
      ctx.reportError(err, { route: "request-code" });
      return reply.code(502).send({ error: "Couldn't send the email right now. Please try again." });
    }
  });

  app.post("/api/auth/verify", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (req, reply) => {
    const body = verifyCodeSchema.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "Enter the 6-digit code" });
    const res = await ctx.auth.verifyCode(body.data.email, body.data.code);
    if (!res) return reply.code(401).send({ error: "Wrong or expired code" });
    reply.setCookie(SESSION_COOKIE, res.sessionToken, ctx.auth.cookieOptions());
    return { ok: true, needsOnboarding: !res.creator.handle };
  });

  app.post("/api/auth/logout", async (req, reply) => {
    await ctx.auth.logout(req.cookies[SESSION_COOKIE]);
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return { ok: true };
  });
}

export async function creatorRoutes(app: FastifyInstance, ctx: AppContext) {
  const { db } = ctx;
  app.addHook("preHandler", ctx.auth.requireCreator);

  const activeToken = async (creatorId: string) => {
    const [t] = await db
      .select()
      .from(overlayTokens)
      .where(and(eq(overlayTokens.creatorId, creatorId), isNull(overlayTokens.revokedAt)))
      .orderBy(desc(overlayTokens.createdAt))
      .limit(1);
    return t;
  };

  // Everything the dashboard needs in one call.
  app.get("/api/me", async (req) => {
    const c = req.creator;
    const [[page], [alerts], [mod], payments, token] = await Promise.all([
      db.select().from(tipPages).where(eq(tipPages.creatorId, c.id)),
      db.select().from(alertSettings).where(eq(alertSettings.creatorId, c.id)),
      db.select().from(moderationSettings).where(eq(moderationSettings.creatorId, c.id)),
      ctx.connections.summary(c.id),
      activeToken(c.id),
    ]);
    const web = ctx.config.webUrl;
    return {
      creator: { id: c.id, email: c.email, handle: c.handle, displayName: c.displayName, bio: c.bio },
      tipPage: page,
      alerts,
      moderation: mod,
      // The creator's own gateway account (null = not connected yet, tip page shows "setting up").
      payments,
      availableGateways: ctx.connections.available(),
      urls: c.handle
        ? {
            tipPage: `${web}/@${c.handle}`,
            alertsOverlay: token ? `${web}/overlay/alerts/${token.token}` : null,
            widgetOverlay: token ? `${web}/overlay/widget/${token.token}` : null,
          }
        : null,
    };
  });

  app.post("/api/me/handle", async (req, reply) => {
    const body = z.object({ handle: handleSchema, displayName: z.string().trim().min(1).max(50) }).safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid input" });
    const [taken] = await db.select({ id: creators.id }).from(creators).where(eq(creators.handle, body.data.handle));
    if (taken && taken.id !== req.creator.id) return reply.code(409).send({ error: "That handle is taken" });
    await db
      .update(creators)
      .set({ handle: body.data.handle, displayName: body.data.displayName })
      .where(eq(creators.id, req.creator.id));
    return { ok: true };
  });

  app.put("/api/me/tip-page", async (req, reply) => {
    const body = tipPageSettingsSchema.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid input" });
    const { displayName, bio, ...page } = body.data;
    const presets = [...new Set(page.presetAmountsMinor)].sort((a, b) => a - b);
    if (presets[0]! < page.minAmountMinor) return reply.code(400).send({ error: "Preset amounts must be ≥ minimum" });
    await db.transaction(async (tx) => {
      await tx.update(creators).set({ displayName, bio }).where(eq(creators.id, req.creator.id));
      await tx.update(tipPages).set({ ...page, presetAmountsMinor: presets }).where(eq(tipPages.creatorId, req.creator.id));
    });
    return { ok: true };
  });

  app.put("/api/me/alerts", async (req, reply) => {
    const body = alertSettingsSchema.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid input" });
    await db.update(alertSettings).set(body.data).where(eq(alertSettings.creatorId, req.creator.id));
    return { ok: true };
  });

  app.put("/api/me/moderation", async (req, reply) => {
    const body = moderationSettingsSchema.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid input" });
    await db
      .update(moderationSettings)
      .set({ ...body.data, blockedWords: [...new Set(body.data.blockedWords)] })
      .where(eq(moderationSettings.creatorId, req.creator.id));
    return { ok: true };
  });

  // ── tips ──
  app.get<{ Querystring: { status?: string; limit?: string; before?: string; from?: string } }>("/api/me/tips", async (req) => {
    const statuses = (req.query.status ?? "")
      .split(",")
      .filter((s): s is (typeof TIP_STATUSES)[number] => (TIP_STATUSES as readonly string[]).includes(s));
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
    const before = req.query.before ? new Date(req.query.before) : null;
    const from = req.query.from ? new Date(req.query.from) : null;
    const rows = await db
      .select()
      .from(tips)
      .where(
        and(
          eq(tips.creatorId, req.creator.id),
          statuses.length ? inArray(tips.status, statuses) : inArray(tips.status, [...PAID_STATUSES, "refunded", "disputed"]),
          before && !isNaN(before.getTime()) ? lt(tips.createdAt, before) : undefined,
          from && !isNaN(from.getTime()) ? gte(tips.createdAt, from) : undefined,
        ),
      )
      .orderBy(desc(tips.createdAt))
      .limit(limit);
    return {
      tips: rows.map((t) => ({
        id: t.id,
        name: t.supporterName,
        amountMinor: t.amountMinor,
        platformFeeMinor: t.platformFeeMinor,
        message: t.message,
        rawMessage: t.rawMessage,
        media: t.media,
        flags: t.moderationFlags,
        status: t.status,
        source: t.source,
        createdAt: t.createdAt,
        paidAt: t.paidAt,
        shownAt: t.shownAt,
      })),
    };
  });

  app.get("/api/me/stats", async (req) => {
    // "Today" means today in the creator's timezone (IST by default), not the server's UTC day.
    const [{ start }] = (await db.execute(
      sql`select (date_trunc('day', now() at time zone ${ctx.config.timezone}) at time zone ${ctx.config.timezone}) as start`,
    )) as unknown as [{ start: string | Date }];
    const startOfDay = new Date(start);
    const agg = (since?: Date) =>
      db
        .select({
          count: sql<number>`count(*)::int`,
          grossMinor: sql<number>`coalesce(sum(${tips.amountMinor}), 0)::int`,
          feeMinor: sql<number>`coalesce(sum(${tips.platformFeeMinor}), 0)::int`,
        })
        .from(tips)
        .where(
          and(
            eq(tips.creatorId, req.creator.id),
            inArray(tips.status, [...PAID_STATUSES]),
            since ? gte(tips.paidAt, since) : undefined,
          ),
        );
    const [[today], [allTime], [held]] = await Promise.all([
      agg(startOfDay),
      agg(),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(tips)
        .where(and(eq(tips.creatorId, req.creator.id), eq(tips.status, "held"))),
    ]);
    return { today, allTime, heldCount: held?.count ?? 0 };
  });

  // Money collected in a date range (viewer's time zone), with the previous period for comparison.
  app.get<{ Querystring: { from?: string; to?: string; tz?: string } }>("/api/me/analytics", async (req, reply) => {
    const from = new Date(req.query.from ?? "");
    const to = new Date(req.query.to ?? "");
    if (isNaN(from.getTime()) || isNaN(to.getTime()) || to <= from) {
      return reply.code(400).send({ error: "Pick a valid date range" });
    }
    if (to.getTime() - from.getTime() > 5 * 366 * 86_400_000) return reply.code(400).send({ error: "Pick a range of 5 years or less" });
    // Only accept real IANA zone names; anything else falls back to the server's configured zone.
    const tz = req.query.tz && /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(req.query.tz) ? req.query.tz : ctx.config.timezone;
    try {
      return await creatorAnalytics(db, req.creator.id, from, to, tz);
    } catch (err) {
      if (tz !== ctx.config.timezone && /time zone/i.test((err as Error).message)) {
        return creatorAnalytics(db, req.creator.id, from, to, ctx.config.timezone);
      }
      throw err;
    }
  });

  // Paid tips grouped by where they came from (the tip link's ?src=, e.g. yt / twitch). No source = "direct".
  app.get("/api/me/stats/sources", async (req) => {
    const rows = await db
      .select({
        source: tips.source,
        count: sql<number>`count(*)::int`,
        grossMinor: sql<number>`coalesce(sum(${tips.amountMinor}), 0)::int`,
      })
      .from(tips)
      .where(and(eq(tips.creatorId, req.creator.id), inArray(tips.status, [...PAID_STATUSES])))
      .groupBy(tips.source);
    return { sources: rows.map((r) => ({ source: r.source ?? "direct", count: r.count, grossMinor: r.grossMinor })) };
  });

  for (const action of ["approve", "reject", "replay"] as const) {
    app.post<{ Params: { id: string } }>(`/api/me/tips/:id/${action}`, async (req) => {
      await ctx.tips[action](req.creator.id, req.params.id);
      return { ok: true };
    });
  }

  // ── overlay ──
  app.get("/api/me/overlay/status", async (req) => ctx.realtime.status(req.creator.id));

  app.post("/api/me/overlay/test-alert", async (req) => {
    const [s] = await db.select().from(alertSettings).where(eq(alertSettings.creatorId, req.creator.id));
    await ctx.realtime.sendTestAlert(req.creator.id, {
      name: "Test Supporter",
      amountMinor: 10000,
      currency: "INR",
      message: "This is a test alert from ownStream. Looking good! 🎉",
      media: "gif-hype",
      durationMs: s?.durationMs ?? 8000,
      sound: s?.soundEnabled ?? true,
      tts: s?.ttsEnabled ?? false,
    });
    return { ok: true, ...ctx.realtime.status(req.creator.id) };
  });

  app.post("/api/me/overlay/control", async (req, reply) => {
    const body = z.object({ action: z.enum(["pause", "resume", "skip"]) }).safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "Invalid action" });
    ctx.realtime.control(req.creator.id, body.data.action);
    return ctx.realtime.status(req.creator.id);
  });

  app.post("/api/me/overlay/rotate", async (req) => {
    const old = await activeToken(req.creator.id);
    const token = newOverlayToken();
    await db.transaction(async (tx) => {
      if (old) await tx.update(overlayTokens).set({ revokedAt: new Date() }).where(eq(overlayTokens.id, old.id));
      await tx.insert(overlayTokens).values({ creatorId: req.creator.id, token });
    });
    if (old) ctx.realtime.revokeToken(req.creator.id, old.token);
    return { ok: true };
  });

  // ── payments: the creator's own Razorpay account. Fans pay the creator directly; OwnStream never holds funds ──
  app.get("/api/me/payments", async (req) => ({
    payments: await ctx.connections.summary(req.creator.id),
    availableGateways: ctx.connections.available(),
  }));

  app.put("/api/me/payments", { config: { rateLimit: { max: 10, timeWindow: "10 minutes" } } }, async (req, reply) => {
    if (!req.creator.handle) return reply.code(400).send({ error: "Pick a handle first" });
    const body = connectPaymentsSchema.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Check your keys" });
    await ctx.connections.connect(req.creator.id, body.data);
    return { payments: await ctx.connections.summary(req.creator.id) };
  });

  app.delete("/api/me/payments", async (req) => {
    await ctx.connections.disconnect(req.creator.id);
    return { payments: null };
  });
}
