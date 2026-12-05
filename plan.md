# OwnStream: Plan

A QR- or link-based tipping system that replaces YouTube Super Chat, Twitch Bits and similar features. Viewers scan a QR code on stream, or tap a link in the pinned comment. They pick an amount, add a name and message, and pay. Once the payment is **verified by the server**, the message appears on the creator's stream through an OBS overlay.

> **Assumption:** India first (UPI is the dominant way people pay here), with global card payments in a later phase. Sections marked 🌍 cover the global variant.

---

## 1. Why this exists

| Problem with platform Super Chat | What OwnStream does |
|---|---|
| The platform keeps about 30% of every Super Chat | Platform fee of about 0–5%, plus the gateway fee of about 2% (0% on UPI in some plans) |
| Payouts are slow (monthly, with thresholds) | Payouts T+1 or T+2 straight to the creator's bank |
| Only works on one platform | One QR code works on YouTube, Twitch, Instagram Live, Kick and offline events at the same time |
| The creator doesn't own the supporter relationship | The creator gets a supporter list, leaderboard and export |
| Limited alert customization | Fully custom overlays, sounds, text-to-speech (TTS) and goals |

---

## 2. Actors

- **Creator**: signs up, completes KYC, sets up the tip page and overlay, and goes live.
- **Viewer / supporter**: scans the QR code and pays. No account required.
- **Moderator** (optional): a person the creator trusts to approve or reject held messages live.
- **Platform admin**: handles disputes, abuse reports and payout problems.

---

## 3. End-to-end flows

### 3.1 Creator onboarding (one time)

```
Sign up (Google / email OTP)
  → Choose handle  → ownstream.in/@handle
  → KYC + bank / UPI payout account (handled by the payment provider's onboarding)
  → Configure tip page: min amount, preset amounts, currency, theme, avatar
  → Configure alerts: template, sound, TTS on/off, minimum amount for TTS, display duration
  → Configure moderation: profanity filter, auto-approve or hold-for-review, blocked words
  → Copy 2 Browser Source URLs into OBS:
       1. Alert overlay      https://ownstream.in/overlay/alerts/<secret_token>
       2. QR / goal widget   https://ownstream.in/overlay/widget/<secret_token>
  → Click "Send test alert" → sees it in OBS ✅
```

### 3.2 Going live

1. The creator starts the stream. The QR widget already shows on screen through the OBS browser source.
2. The creator pins a comment: `Support me 👉 ownstream.in/@handle`.
3. The overlay holds a WebSocket connection open to OwnStream, and the dashboard shows "🟢 Overlay connected".

### 3.3 Viewer tips (the core loop)

```
Viewer scans QR / clicks link
  → Tip page (mobile-first, loads in < 1s, no login)
      - preset amounts [₹50] [₹100] [₹500] [custom]
      - name (optional; "Anonymous" by default)
      - message (max ~200 chars; limit grows with amount, like Super Chat tiers)
      - live preview of how the alert will look
  → "Pay ₹100"
  → Backend creates Tip(status=PENDING) + gateway Order
  → Gateway checkout (UPI intent / QR / card / netbanking)
  → Viewer pays in their UPI app
  → Gateway → WEBHOOK → Backend   ← the ONLY trusted signal of payment
      - verify signature
      - verify amount + order id match the Tip
      - idempotent: ignore duplicate webhooks
      - Tip → PAID
  → Moderation step (auto filter, then auto-approve or hold for review)
  → Tip → APPROVED → pushed to alert queue
  → Realtime gateway → creator's overlay (WebSocket)
  → Overlay plays animation + sound + TTS → ACKs "shown"
  → Tip → SHOWN
  → Viewer's tip page shows "✅ Sent! Your message is in the queue"
```

**Rule:** the browser's "payment success" redirect is never trusted. Only the server-verified webhook moves a tip to PAID. This blocks fake-screenshot and fake-callback fraud.

### 3.4 Tip state machine

```
CREATED ──► PENDING_PAYMENT ──► PAID ──► APPROVED ──► QUEUED ──► SHOWN
                │                  │        ▲
                ▼                  ▼        │ (mod approves)
             EXPIRED            HELD ───────┘
             FAILED               │
                                  ▼
                              REJECTED (money still goes to creator; message just not shown)

Any PAID+ state ──► REFUNDED / DISPUTED (chargeback)
```

### 3.5 Payouts

- **Platform-managed mode (default):** the gateway splits each payment automatically (Razorpay Route, Cashfree Easy Split; 🌍 Stripe Connect). The creator's share settles to their bank T+1 or T+2, and OwnStream's fee settles to OwnStream. OwnStream **never holds the money**.
- **Bring-your-own-gateway mode (for larger creators):** the creator connects their own Razorpay or Stripe account through OAuth or API keys. Money goes 100% directly to them, and OwnStream bills a software subscription instead of a per-tip fee.

---

## 4. Payment architecture (the key decision)

### Options considered

| Option | Verified? | Direct to creator? | Verdict |
|---|---|---|---|
| A. Plain UPI QR for the creator's own VPA (`upi://pay?pa=creator@okicici`) | ❌ No webhook; can only trust screenshots or UTR numbers the viewer types in | ✅ | **Reject for alerts.** Anyone could fake a tip and put a message on screen. Could exist only as an unverified "direct UPI" option with no alert. |
| B. OwnStream collects the money and pays creators manually | ✅ | ❌ | **Reject.** Holding third-party funds in India requires an RBI Payment Aggregator licence. |
| C. Gateway marketplace / split payments (Razorpay Route, Cashfree, Stripe Connect) | ✅ webhook | ✅ auto-split to the creator's linked account | **✅ Default.** The gateway is the licensed PA and handles KYC. |
| D. Creator's own gateway account (BYO keys) | ✅ webhook | ✅ 100% | **✅ Pro tier.** Simplest legally; OwnStream is pure software. |

### Provider choice
- **India:** Razorpay (Route for splits, UPI intent, strong webhooks). Cashfree is the backup.
- 🌍 **Global:** Stripe Connect (Express accounts). It also supports Apple Pay and Google Pay.
- Put the gateway behind a `PaymentProvider` interface (`createOrder`, `verifyWebhook`, `refund`, `onboardCreator`) so providers can be swapped.

### Verification checklist (every webhook)
1. Verify the HMAC signature with the webhook secret.
2. Look up the Tip by `gateway_order_id`. Reject if it's unknown.
3. Check `amount` and `currency` against the Tip record. Never trust amounts from the client.
4. Make it idempotent: there's a unique constraint on `gateway_payment_id`, and a replayed webhook is a no-op.
5. Only `payment.captured` (or `checkout.session.completed` 🌍) triggers an alert.
6. Respond 200 quickly and do the heavy work in a background job.
7. Run a **reconciliation cron** every few minutes that polls the gateway for PENDING tips older than N minutes, in case a webhook was missed.

---

## 5. OBS / streaming software integration

Every major streaming tool (OBS Studio, Streamlabs Desktop, XSplit, vMix, Meld, Prism, and Twitch Studio) supports a **Browser Source**, which is a web page rendered as a transparent layer. Building on that makes OwnStream work everywhere without a native plugin.

### Phase 1: Browser Source overlays (MVP)
| Overlay URL | Purpose |
|---|---|
| `/overlay/alerts/<token>` | Transparent page that shows tip alerts one at a time (animation + sound + TTS) |
| `/overlay/widget/<token>` | QR code + "Scan to support" + optional goal bar |
| `/overlay/ticker/<token>` | Scrolling recent-supporters ticker |
| `/overlay/leaderboard/<token>` | Top supporters for this stream, today, or all time |

- `<token>` is a long random secret. It can be rotated from the dashboard if it leaks on stream.
- The page connects to `wss://rt.ownstream.in` using that token and authenticates as the overlay.
- It auto-reconnects with backoff. Tips that arrive while the overlay is offline stay in the queue and play when it reconnects.
- The overlay sends `ack(shown)` after each alert so the server knows what has been displayed.
- Setup is just "Add Browser Source → paste URL → 1920×1080". The page's own background stays transparent.

### Phase 2: Control dock inside OBS
- `/dock/<token>` is a compact control panel. Add it in OBS via **Docks → Custom Browser Docks**.
- It has buttons to pause alerts, skip the current one, replay, approve or reject held messages, mute TTS, and an "emergency hide all" switch.
- It also shows the live tip feed and the session total.

### Phase 3: Deeper integrations (optional)
- **obs-websocket** (built into OBS 28+): a companion desktop app or the dashboard can switch scenes or toggle sources on big tips, for example "₹5000+ → play the confetti scene".
- **Chat bots:** post "❤️ Rahul tipped ₹500: great stream!" into YouTube or Twitch live chat through their APIs.
- **Stream Deck plugin** for pause, skip and replay.

---

## 6. System architecture

```
                         ┌───────────────────────────────┐
  Viewer phone ─────────►│  Web App (Next.js)            │
  (tip page)             │  - /@handle tip page (SSR)    │
                         │  - creator dashboard          │
  Creator browser ──────►│  - overlay pages (static JS)  │
                         └──────────────┬────────────────┘
                                        │ REST
                         ┌──────────────▼────────────────┐       ┌────────────────────┐
                         │  API service (Node/TS)        │◄──────│ Payment gateway    │
                         │  - auth, creators, tips       │webhook│ Razorpay / Stripe  │
                         │  - create order               │──────►│                    │
                         │  - webhook endpoint           │ API   └────────────────────┘
                         └───┬───────────────┬───────────┘
                             │               │ enqueue
                     ┌───────▼─────┐   ┌─────▼──────────────────┐
                     │ PostgreSQL  │   │ Redis                  │
                     │ (source of  │   │ - BullMQ job queues    │
                     │  truth)     │   │ - pub/sub for realtime │
                     └───────▲─────┘   └─────┬───────────▲──────┘
                             │               │           │
                     ┌───────┴───────────────▼──┐   ┌────┴─────────────────────┐
                     │ Workers                  │   │ Realtime gateway (WS)    │
                     │ - process payment        │──►│ - overlay connections    │
                     │ - moderation filter      │pub│ - dock connections       │
                     │ - TTS generation         │   │ - per-creator rooms      │
                     │ - reconciliation cron    │   └────────────┬─────────────┘
                     │ - notifications          │                │ wss
                     └──────────┬───────────────┘                ▼
                                │                        OBS Browser Source
                         ┌──────▼──────┐                 (alerts / widget / dock)
                         │ Object store│
                         │ (R2 / S3)   │  ← TTS audio, custom sounds, avatars
                         └─────────────┘
```

### Tech stack (recommended)
| Layer | Choice | Why |
|---|---|---|
| Frontend | Next.js (App Router) + Tailwind | SSR tip page for fast loads; one codebase for dashboard and overlays |
| API | Node.js + TypeScript (Fastify or NestJS) | Shares types with the frontend; good gateway SDKs |
| DB | PostgreSQL (Neon / Supabase / RDS) + Prisma or Drizzle | Transactions and constraints matter for money |
| Queue + pub/sub | Redis + BullMQ | Retries, delayed jobs, cron |
| Realtime | `ws` / Socket.IO, scaled horizontally through the Redis adapter | Overlay push |
| TTS | Google Cloud TTS / Azure TTS (Hindi + English voices) | Cache the audio in R2 |
| Hosting | Vercel (web) + Fly.io / Railway / AWS (API, WS, workers) | WS needs long-lived connections, which serverless can't hold |
| Monitoring | Sentry + uptime pings + a webhook failure alert | Missed webhooks mean missed money |

Start as **one monorepo** (`apps/web`, `apps/api`, `apps/realtime`, `apps/worker`, `packages/shared`). For the MVP, the API, worker and realtime gateway can run as one process and be split later.

---

## 7. Data model (core tables)

```
creators        id, handle (unique), display_name, avatar_url, email, status,
                kyc_status, payout_mode (platform|byo), created_at

payout_accounts id, creator_id, provider, provider_account_id, status

tip_pages       creator_id, min_amount, preset_amounts[], currency, theme,
                message_max_len, allow_anonymous, is_live_only

overlay_tokens  id, creator_id, token_hash, type (alerts|widget|dock|...), revoked_at

alert_settings  creator_id, template, sound_url, duration_ms, tts_enabled,
                tts_min_amount, tiers JSON (amount → style/duration)

moderation      creator_id, mode (auto|hold_all|hold_above_risk), blocked_words[],
                blocked_supporters[], link_filter, profanity_level

tips            id, creator_id, amount_minor, currency, supporter_name, message,
                supporter_email?, status, moderation_status, risk_score,
                gateway, gateway_order_id (unique), gateway_payment_id (unique),
                platform_fee_minor, created_at, paid_at, shown_at

alert_events    id, tip_id, overlay_session_id, event (queued|shown|skipped|replayed), at

goals           id, creator_id, title, target_minor, current_minor, active
webhook_log     id, provider, event_id (unique), payload, processed_at, error
```

Store money as **integer minor units** (paise or cents). Never use floats.

---

## 8. API surface (MVP)

```
Public
  GET  /api/c/:handle                 → tip page config
  POST /api/c/:handle/tips            → {amount, name, message} → creates Tip + gateway order
  GET  /api/tips/:id/status           → viewer polls / SSE for "sent" confirmation
  POST /api/webhooks/:provider        → gateway webhooks

Creator (authenticated)
  GET/PUT  /api/me/tip-page
  GET/PUT  /api/me/alerts
  GET/PUT  /api/me/moderation
  GET      /api/me/tips?status=&from=&to=
  POST     /api/me/tips/:id/approve | reject | replay
  POST     /api/me/overlay-tokens/rotate
  POST     /api/me/test-alert
  POST     /api/me/payouts/onboard     → returns gateway onboarding link

Realtime (wss, auth by overlay token)
  server → overlay : alert.show {tipId, name, amount, message, ttsUrl, style}
                     control.pause | control.resume | control.skip | goal.update
  overlay → server : alert.ack {tipId, state: shown|skipped}
  server → dock    : tip.new, tip.held, queue.update
  dock → server    : approve, reject, skip, pause, replay
```

---

## 9. Moderation & safety

A message on stream is the creator's liability, so moderation is a core feature, not a bonus.

- **Automatic filters:** profanity lists (English, Hindi and Hinglish, including transliterated slurs), link and phone-number stripping, a character limit, a repeated-character and emoji-spam cap, and Unicode normalisation to stop look-alike-letter bypasses.
- **Optional AI moderation:** classify the message (hate, sexual, self-harm, doxxing) into a risk score. High risk → HELD.
- **Modes:** auto-approve, hold-all (approve from the dock), or hold only when flagged.
- **TTS safety:** TTS only above a minimum amount, and it skips anything flagged.
- **Name filter:** supporter names go through the same filter.
- **Blocklist:** by name, email or payment fingerprint.
- **Panic button:** the dock clears the screen and pauses all alerts instantly.
- **Rejected ≠ refunded:** the money still reaches the creator; only the message isn't shown. Tell viewers this on the tip page.

---

## 10. Security & fraud

- The overlay token is a secret: only its hash is stored, it can be rotated, and the dashboard warns "don't show this URL on stream".
- Webhooks: signature verification, IP allowlist where the provider supports it, and idempotency keys.
- Card-testing fraud: a minimum amount (₹10 or $1), rate limits per IP and device, invisible CAPTCHA (Turnstile) on the tip form, and the gateway's own risk engine.
- Chargebacks: alerts already shown can't be undone. Track dispute rate per creator, and offer a delay-alert option for card payments (UPI is low-risk because it is push-based).
- Minimal personal data: an email is only needed for a receipt. Don't expose supporter emails in the overlay.
- Dashboard auth: short-lived sessions, 2FA for creators with payouts enabled.

---

## 11. Legal / compliance checklist (get a CA or lawyer to confirm)

- [ ] Use a licensed payment aggregator (Razorpay or Stripe), since OwnStream never holds funds.
- [ ] Creator KYC is handled through the gateway's linked-account onboarding.
- [ ] GST is due on OwnStream's platform fee, and the business needs GST registration.
- [ ] Creators are responsible for income tax on tips. Provide downloadable statements.
- [ ] Terms of service, privacy policy, refund policy (tips are generally non-refundable except for fraud) and content policy.
- [ ] Check each platform's rules on external payment links and QR codes. Third-party tip links (Streamlabs, Ko-fi and similar) are widely used on YouTube and Twitch, but re-check current policies.
- [ ] Gambling-style features (spin wheels and similar) are **out of scope**.

---

## 12. Business model

- **Free tier:** 0–5% platform fee per tip, on top of the gateway fee.
- **Pro (₹299–499/month):** 0% platform fee, BYO gateway, custom domain, advanced overlays, AI moderation, analytics.
- Still far cheaper than YouTube's ~30% cut, and that is the main pitch.

---

## 13. Build milestones

> **Progress (2026-12-06):** Phase 0 ✅ and Phase 1 ✅ are built and tested (`pnpm test`, `pnpm e2e`), and the full flow has been walked through in a browser. Razorpay code is written but not yet run against a live Razorpay test account (needs keys); everything else runs on the mock provider.

### Phase 0: Spike (prove the risky part) ✅
- [x] Create order → pay → signed webhook → push to overlay over WebSocket. Done with a **mock gateway** that sends real HMAC-signed webhooks over HTTP, so it exercises the same code path Razorpay will.
- [x] **Exit criteria met:** payment → overlay in about 40–80 ms locally (target was < 3 s).
- [ ] Repeat against Razorpay test mode once API keys are available.

### Phase 1: MVP (single creator works end to end) ✅
- [x] Creator auth (email OTP), handle and tip page
- [x] Razorpay Route split payments (order `transfers`). *MVP shortcut: the creator pastes their linked-account id; API-driven onboarding moves to Phase 2.*
- [x] Webhook processing (signature, idempotency, amount check), state machine, reconciliation job
- [x] Alert overlay (Super Chat-style amount tiers, chime, browser TTS beta) + QR widget overlay
- [x] Profanity filter (English, Hinglish, Devanagari, leet, spaced letters) + hold/approve in the dashboard
- [x] Tip history + totals in the dashboard
- [x] Test-alert button, overlay connection status, pause/resume/skip, rotate overlay URL

**Deviations from the plan, on purpose:**
- One process with an in-memory event bus instead of Redis/BullMQ (§6 allowed this for the MVP). Redis comes in when the realtime gateway is split out.
- Overlay tokens are stored in plaintext (not hashed) so the dashboard can always show the URL, like Streamlabs. They are read-only and rotatable.
- The `CREATED` state is folded into `PENDING_PAYMENT`, because the row and the gateway order are created in the same request.
- Login codes are printed to the server log; an email provider (Resend/SES) is still a TODO.
- Turnstile CAPTCHA on the tip form is not done yet; rate limiting is.

### Phase 2: Creator-ready
- OBS control dock (pause, skip, replay, approve)
- TTS (Hindi + English), amount tiers with different styles and durations
- Goals bar, recent-supporters ticker, leaderboard
- Viewer receipt email, tip status page
- Alert template editor (colors, fonts, GIF or animation, custom sound upload)
- Analytics: per-stream totals, top supporters, CSV export

### Phase 3: Growth
- 🌍 Stripe Connect for international viewers (multi-currency)
- BYO-gateway Pro tier
- AI moderation, moderator roles
- YouTube and Twitch chat bot announcements
- obs-websocket scene triggers, Stream Deck plugin
- Memberships or recurring support, polls or "tip to vote"

---

## 14. Edge cases to handle

| Case | Handling |
|---|---|
| Viewer closes the page right after paying | The webhook still arrives → the tip still shows. The status page is reachable later through the receipt. |
| Webhook is delayed or lost | The reconciliation cron polls the gateway for stale PENDING tips |
| Duplicate webhooks | Unique `gateway_payment_id` + a `webhook_log.event_id` check |
| Overlay is offline (OBS closed) | Tips stay QUEUED and play on reconnect, or the creator chooses "skip tips received while offline" |
| Many tips at once (raid or hype moment) | FIFO queue, the shortest display duration under load, optional "combo" batching |
| Stream delay (10–30s) | Expected, and the tip page tells viewers. Low-latency mode is up to the creator. |
| Refund or chargeback after the alert was shown | Mark DISPUTED, deduct from the creator's balance through the gateway, flag the supporter |
| Creator's KYC not done yet | The tip page is disabled ("Creator is setting up payments") |
| Same QR on multiple platforms at once | Works by design. Optionally add `?src=yt` or `?src=twitch` to track the source per platform. |
| Overlay URL leaked on stream | One-click rotate; the old token stops working immediately |

---

## 15. Open questions

1. Launch market: India-only (UPI) at first, or global from day one?
2. Platform fee %, or subscription-only?
3. Brand name and domain (`ownstream.in`?).
4. Will there ever be a viewer account (supporter profiles, badges), or does tipping stay account-less?
5. Native mobile app for creators (a moderation dock on the phone), or web-only?
