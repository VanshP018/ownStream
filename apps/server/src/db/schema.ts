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
// How a tip's creator share reaches the creator's bank:
//  auto     – settled automatically by the gateway (tips from before withdrawals existed)
//  held     – parked on hold at the gateway until the creator withdraws
//  released – released by a withdrawal; the gateway pays it out on its next settlement
export const tipSettlement = pgEnum("tip_settlement", ["auto", "held", "released"]);
export const withdrawalStatus = pgEnum("withdrawal_status", ["processing", "paid", "failed"]);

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
  // Settlement bank, as entered by the creator. Only the last 4 digits of the account are kept here;
  // the full number (and PAN) go straight to the gateway.
  bankLast4: text("bank_last4"),
  bankIfsc: text("bank_ifsc"),
  beneficiaryName: text("beneficiary_name"),
  bankStatus: text("bank_status"), // pending | verified | failed (gateway penny-drop check)
  // Razorpay Route product configuration id (acc_prd_xxx), needed to change the settlement bank.
  productConfigId: text("product_config_id"),
  createdAt: createdAt(),
});

export const withdrawals = pgTable(
  "withdrawals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    creatorId: uuid("creator_id").notNull().references(() => creators.id, { onDelete: "cascade" }),
    amountMinor: integer("amount_minor").notNull(),
    tipCount: integer("tip_count").notNull(),
    status: withdrawalStatus("status").notNull().default("processing"),
    bankLast4: text("bank_last4"),
    failureReason: text("failure_reason"),
    createdAt: createdAt(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
  },
  (t) => [index("withdrawals_creator_idx").on(t.creatorId, t.createdAt), index("withdrawals_status_idx").on(t.status)],
);

export const tipPages = pgTable("tip_pages", {
  creatorId: uuid("creator_id").primaryKey().references(() => creators.id, { onDelete: "cascade" }),
  minAmountMinor: integer("min_amount_minor").notNull().default(1000),
  presetAmountsMinor: integer("preset_amounts_minor").array().notNull().default(sql`'{5000,10000,20000,50000}'`),
  currency: text("currency").notNull().default("INR"),
  messageMaxLen: integer("message_max_len").notNull().default(200),
  allowAnonymous: boolean("allow_anonymous").notNull().default(true),
  // Built-in stickers / GIFs on tips (catalog in @ownstream/shared media.ts).
  mediaEnabled: boolean("media_enabled").notNull().default(true),
  mediaMinAmountMinor: integer("media_min_amount_minor").notNull().default(0),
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
    // Built-in sticker or GIF id the viewer attached (null = none).
    media: text("media"),
    supporterEmail: text("supporter_email"),
    source: text("source"),
    status: tipStatus("status").notNull().default("pending_payment"),
    moderationFlags: jsonb("moderation_flags").$type<string[]>().notNull().default([]),
    gateway: text("gateway").notNull(),
    gatewayOrderId: text("gateway_order_id").notNull().unique(),
    gatewayPaymentId: text("gateway_payment_id").unique(),
    // Gateway transfer carrying the creator share (Razorpay trf_xxx), and how it settles.
    gatewayTransferId: text("gateway_transfer_id"),
    settlement: tipSettlement("settlement").notNull().default("auto"),
    withdrawalId: uuid("withdrawal_id").references(() => withdrawals.id),
    createdAt: createdAt(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    queuedAt: timestamp("queued_at", { withTimezone: true }),
    shownAt: timestamp("shown_at", { withTimezone: true }),
  },
  (t) => [
    index("tips_creator_status_idx").on(t.creatorId, t.status),
    index("tips_status_created_idx").on(t.status, t.createdAt),
    index("tips_creator_settlement_idx").on(t.creatorId, t.settlement),
    index("tips_withdrawal_idx").on(t.withdrawalId),
  ],
);

export const alertEvents = pgTable("alert_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  tipId: uuid("tip_id").notNull().references(() => tips.id, { onDelete: "cascade" }),
  event: text("event").notNull(), // status transitions: paid | held | queued | shown | skipped | rejected | replayed ...
  actor: text("actor").notNull(), // webhook | checkout | reconcile | overlay | creator | system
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
export type Withdrawal = typeof withdrawals.$inferSelect;
