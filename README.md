# OwnStream

QR / link tipping for live streams: a replacement for Super Chat. Viewers scan a QR code on stream, pay with UPI, and their message appears in OBS once the payment is **server-verified**. See [plan.md](plan.md) for the architecture and roadmap.

## Run it locally

```bash
docker compose up -d          # Postgres on :5433 (also creates ownstream_test)
cp .env.example .env          # defaults use the mock payment provider, no keys needed
pnpm install
pnpm dev                      # API on :4000 (applies DB migrations on boot), web on :3000
```

1. Open http://localhost:3000/login. In dev mode the login code is shown on screen (and printed in the server log).
2. Pick a handle, then on **Payments** click **Use simulated payments** (or connect your Razorpay test keys).
3. In OBS: **Sources → + → Browser**, paste the *Alerts overlay* URL from the dashboard, 1920×1080. Add the *QR widget* URL as a second source (400×520).
4. Open your tip page (`/@yourhandle`), pay with the **mock UPI checkout**, and watch the alert pop up in OBS.

The mock checkout can also simulate a failed payment, or a payment whose webhook gets lost (the reconciliation job recovers it within about 2 minutes).

## How payments work

ownStream never holds money. Each creator connects **their own Razorpay account** on the dashboard (Payments page: Key ID + Key Secret). Fans pay the creator directly through Razorpay Checkout, and Razorpay settles to the creator's bank. ownStream uses the keys only to create orders and to confirm payments, which is what triggers the alert on stream.

A tip is marked paid (and sent to the OBS overlay) by whichever of these arrives first; the others are no-ops:

1. **Checkout callback**: the fan's browser sends the payment id and signature to `POST /api/tips/:id/verify`. The server checks the signature with the creator's key secret, then asks the creator's Razorpay account (server to server) whether the order was captured. Amounts always come from Razorpay, never the browser.
2. **Webhook (optional, per creator)**: `{API_URL}/api/webhooks/razorpay/{creatorId}`, signed with a secret ownStream generates for that creator (both shown on the Payments page). Also the only source of refunds and disputes.
3. **Reconciliation job**: every minute, checks tips pending for over 2 minutes (fan closed the tab and no webhook).

Every event is scoped to the creator whose account it came from, so one creator's (validly signed) webhook can't mark another creator's tip paid. Key secrets are stored AES-256-GCM encrypted with `PAYMENT_KEYS_SECRET`.

### Trying it with Razorpay test keys

1. Razorpay Dashboard (Test mode) → Account & Settings → API Keys → generate a key.
2. ownStream dashboard → Payments → paste the Key ID (`rzp_test_…`) and Key Secret. The tip page shows a test-mode banner.
3. Pay on your tip page with one of Razorpay's test cards / test UPI ids. The alert plays on the overlay.
4. Optional webhook: expose the API (`cloudflared tunnel --url http://localhost:4000`), set `API_URL` to it, and add the URL + secret from the Payments page under Razorpay → Webhooks.

## Tests

```bash
pnpm test        # unit tests: money math, state machine, Hinglish moderation filter
pnpm e2e         # end-to-end against a real server + Postgres (uses ownstream_test)
pnpm typecheck
```

`pnpm e2e` covers the money-critical paths: forged webhook signatures, duplicate webhooks, tampered amounts, cross-creator webhooks, forged checkout signatures, checkout-callback verification, failed payments, lost webhooks, disconnecting, moderation holds, OBS being offline, overlays crashing mid-alert, and token rotation.

## Production

See **[DEPLOY.md](DEPLOY.md)**. It's one `docker compose -f docker-compose.prod.yml up -d --build` behind Caddy (automatic HTTPS). The production-readiness work (config validation, migrations, CSRF/bot protection, security headers, graceful shutdown, Docker, CI) is described in [plan1.md](plan1.md).

Schema changes: edit `apps/server/src/db/schema.ts`, run `pnpm --filter @ownstream/server db:generate`, and commit the new SQL file in `apps/server/drizzle/`. It's applied automatically on the next boot.

## Layout

```
apps/server     Fastify: REST API, webhooks, WebSocket gateway, reconciliation job
  src/payments    PaymentGateway interface + Razorpay + mock, creators' encrypted connections
  src/tips        tip state machine (the only code that marks money as paid)
  src/realtime    per-creator alert queue → OBS overlays
  src/moderation  profanity / link / phone filter (English, Hinglish, Devanagari)
  scripts/e2e.ts  end-to-end suite
apps/web        Next.js: tip page, mock checkout, dashboard, OBS overlays
packages/shared types, zod schemas, money helpers, state machine
```
