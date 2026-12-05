import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { MODERATION_MODES, TIP_STATUSES } from "@ownstream/shared";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const tipStatus = pgEnum("tip_status", TIP_STATUSES);
export const moderationMode = pgEnum("moderation_mode", MODERATION_MODES);
export const payoutStatus = pgEnum("payout_status", ["pending", "active", "suspended"]);
export const tokenKind = pgEnum("token_kind", ["overlay"]);

export const creators = pgTable("creators", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  // Null until the creator picks one during onboarding.
  handle: text("handle").unique(),
  displayName: text("display_name").notNull().default(""),
  bio: text("bio").notNull().default(""),
  createdAt: createdAt(),
});

export const payoutAccounts = pgTable("payout_accounts", {
  creatorId: uuid("creator_id").primaryKey().references(() => creators.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  // Razorpay Route linked account id (acc_xxx) / Stripe Connect account id. Null for mock.
  providerAccountId: text("provider_account_id"),
  status: payoutStatus("status").notNull().default("pending"),
  createdAt: createdAt(),
});

export const tipPages = pgTable("tip_pages", {
  creatorId: uuid("creator_id").primaryKey().references(() => creators.id, { onDelete: "cascade" }),
  minAmountMinor: integer("min_amount_minor").notNull().default(1000),
  presetAmountsMinor: integer("preset_amounts_minor").array().notNull().default(sql`'{5000,10000,20000,50000}'`),
  currency: text("currency").notNull().default("INR"),
  messageMaxLen: integer("message_max_len").notNull().default(200),
  allowAnonymous: boolean("allow_anonymous").notNull().default(true),
});

export const alertSettings = pgTable("alert_settings", {
  creatorId: uuid("creator_id").primaryKey().references(() => creators.id, { onDelete: "cascade" }),
  durationMs: integer("duration_ms").notNull().default(8000),
  soundEnabled: boolean("sound_enabled").notNull().default(true),
  ttsEnabled: boolean("tts_enabled").notNull().default(false),
  ttsMinAmountMinor: integer("tts_min_amount_minor").notNull().default(10000),
  minAlertAmountMinor: integer("min_alert_amount_minor").notNull().default(0),
});

export const moderationSettings = pgTable("moderation_settings", {
  creatorId: uuid("creator_id").primaryKey().references(() => creators.id, { onDelete: "cascade" }),
  mode: moderationMode("mode").notNull().default("hold_flagged"),
  profanityFilter: boolean("profanity_filter").notNull().default(true),
  stripLinks: boolean("strip_links").notNull().default(true),
  blockedWords: text("blocked_words").array().notNull().default(sql`'{}'`),
});

export const overlayTokens = pgTable(
  "overlay_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    creatorId: uuid("creator_id").notNull().references(() => creators.id, { onDelete: "cascade" }),
    kind: tokenKind("kind").notNull().default("overlay"),
    // Stored in plaintext so the dashboard can always show the overlay URL (like Streamlabs).
    // It only grants read access to alerts; rotation revokes it instantly.
    token: text("token").notNull().unique(),
    createdAt: createdAt(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [index("overlay_tokens_creator_idx").on(t.creatorId)],
);

export const tips = pgTable(
  "tips",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    creatorId: uuid("creator_id").notNull().references(() => creators.id, { onDelete: "cascade" }),
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency").notNull().default("INR"),
    platformFeeMinor: integer("platform_fee_minor").notNull(),
    supporterName: text("supporter_name").notNull(),
    // Message exactly as the viewer typed it (for the creator's records / disputes).
    rawMessage: text("raw_message").notNull(),
    // Message after link stripping etc. This is what the overlay shows.
    message: text("message").notNull(),
    supporterEmail: text("supporter_email"),
    source: text("source"),
    status: tipStatus("status").notNull().default("pending_payment"),
    moderationFlags: jsonb("moderation_flags").$type<string[]>().notNull().default([]),
    gateway: text("gateway").notNull(),
    gatewayOrderId: text("gateway_order_id").notNull().unique(),
    gatewayPaymentId: text("gateway_payment_id").unique(),
    createdAt: createdAt(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    queuedAt: timestamp("queued_at", { withTimezone: true }),
    shownAt: timestamp("shown_at", { withTimezone: true }),
  },
  (t) => [
    index("tips_creator_status_idx").on(t.creatorId, t.status),
    index("tips_status_created_idx").on(t.status, t.createdAt),
  ],
);

export const alertEvents = pgTable("alert_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  tipId: uuid("tip_id").notNull().references(() => tips.id, { onDelete: "cascade" }),
  event: text("event").notNull(), // status transitions: paid | held | queued | shown | skipped | rejected | replayed ...
  actor: text("actor").notNull(), // webhook | reconcile | overlay | creator | system
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

export const webhookLog = pgTable(
  "webhook_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    eventId: text("event_id").notNull(),
    eventType: text("event_type").notNull(),
    payload: jsonb("payload").notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    error: text("error"),
  },
  (t) => [uniqueIndex("webhook_log_provider_event_uq").on(t.provider, t.eventId)],
);

export const loginCodes = pgTable("login_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  codeHash: text("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const sessions = pgTable("sessions", {
  // sha256 of the cookie value; the raw value is never stored.
  tokenHash: text("token_hash").primaryKey(),
  creatorId: uuid("creator_id").notNull().references(() => creators.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

export type Tip = typeof tips.$inferSelect;
export type Creator = typeof creators.$inferSelect;
