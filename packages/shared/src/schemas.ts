import { z } from "zod";
import { isMediaId } from "./media";

export const HANDLE_REGEX = /^[a-z0-9_]{3,24}$/;
export const RESERVED_HANDLES = new Set([
  "admin", "api", "app", "dashboard", "login", "logout", "overlay", "dock", "dev", "help",
  "support", "settings", "static", "www", "ownstream", "about", "terms", "privacy",
]);

export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(HANDLE_REGEX, "3–24 characters: lowercase letters, numbers, underscore")
  .refine((h) => !RESERVED_HANDLES.has(h), "This handle is reserved");

/** Viewer → POST /api/c/:handle/tips. Amount is in minor units; server re-validates against creator limits. */
export const createTipSchema = z.object({
  amountMinor: z.number().int().positive().max(10_000_000), // ₹1,00,000 hard cap
  name: z.string().trim().max(40).optional().default(""),
  message: z.string().trim().max(500).optional().default(""),
  /** Optional built-in sticker or GIF id (see media.ts). */
  media: z.string().max(32).refine(isMediaId, "Unknown sticker or GIF").nullable().optional().default(null),
  email: z.union([z.literal(""), z.string().trim().email().max(200)]).optional().default(""),
  source: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{1,16}$/).optional(),
  /** Cloudflare Turnstile token; required when the server has Turnstile configured. */
  turnstileToken: z.string().max(2048).optional(),
});
export type CreateTipInput = z.infer<typeof createTipSchema>;

export const tipPageSettingsSchema = z.object({
  displayName: z.string().trim().min(1).max(50),
  bio: z.string().trim().max(200).default(""),
  minAmountMinor: z.number().int().min(100).max(1_000_000),
  presetAmountsMinor: z.array(z.number().int().min(100).max(10_000_000)).min(1).max(6),
  messageMaxLen: z.number().int().min(0).max(500),
  allowAnonymous: z.boolean(),
  /** Let viewers attach a sticker or GIF, and the smallest tip that can carry one. */
  mediaEnabled: z.boolean().default(true),
  mediaMinAmountMinor: z.number().int().min(0).max(10_000_000).default(0),
});
export type TipPageSettings = z.infer<typeof tipPageSettingsSchema>;

export const alertSettingsSchema = z.object({
  durationMs: z.number().int().min(3000).max(30_000),
  soundEnabled: z.boolean(),
  ttsEnabled: z.boolean(),
  ttsMinAmountMinor: z.number().int().min(0),
  minAlertAmountMinor: z.number().int().min(0),
});
export type AlertSettings = z.infer<typeof alertSettingsSchema>;

export const MODERATION_MODES = ["auto", "hold_flagged", "hold_all"] as const;
export const moderationSettingsSchema = z.object({
  mode: z.enum(MODERATION_MODES),
  profanityFilter: z.boolean(),
  stripLinks: z.boolean(),
  blockedWords: z.array(z.string().trim().toLowerCase().min(1).max(40)).max(500),
});
export type ModerationSettings = z.infer<typeof moderationSettingsSchema>;

export const requestCodeSchema = z.object({ email: z.string().trim().toLowerCase().email().max(200) });
export const verifyCodeSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  code: z.string().trim().regex(/^\d{6}$/),
});

/** Browser → POST /api/tips/:id/verify after checkout. Optional: the server asks the gateway either way. */
export const verifyTipSchema = z.object({
  paymentId: z.string().trim().max(64).optional(),
  signature: z.string().trim().max(256).optional(),
});

/** Creator connects their own Razorpay account (Dashboard → Account & Settings → API Keys). */
export const connectRazorpaySchema = z.object({
  provider: z.literal("razorpay"),
  keyId: z
    .string()
    .trim()
    .regex(/^rzp_(live|test)_[A-Za-z0-9]{6,32}$/, "Key ID looks like rzp_live_XXXXXXXXXXXXXX"),
  keySecret: z.string().trim().min(8, "Paste your Key Secret").max(128),
});
export const connectPaymentsSchema = z.discriminatedUnion("provider", [
  connectRazorpaySchema,
  /** Simulated payments (dev / demo servers only). */
  z.object({ provider: z.literal("mock") }),
]);
export type ConnectPaymentsInput = z.infer<typeof connectPaymentsSchema>;
