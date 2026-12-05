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
2. Pick a handle, then click **Activate test payouts** on the dashboard.
3. In OBS: **Sources → + → Browser**, paste the *Alerts overlay* URL from the dashboard, 1920×1080. Add the *QR widget* URL as a second source (400×520).
4. Open your tip page (`/@yourhandle`), pay with the **mock UPI checkout**, and watch the alert pop up in OBS.

The mock checkout can also simulate a failed payment, or a payment whose webhook gets lost (the reconciliation job recovers it within about 2 minutes).

## Tests

```bash
pnpm test        # unit tests: money math, state machine, Hinglish moderation filter
pnpm e2e         # end-to-end against a real server + Postgres (uses ownstream_test)
pnpm typecheck
```

`pnpm e2e` covers the money-critical paths: forged webhook signatures, duplicate webhooks, tampered amounts, failed payments, lost webhooks, moderation holds, OBS being offline, overlays crashing mid-alert, and token rotation.

## Switching to Razorpay (test mode)

1. Razorpay Dashboard (test mode) → API keys → put them in `.env`, and set `PAYMENT_PROVIDER=razorpay`.
2. Enable **Route** and create a linked account for the creator. Paste its `acc_…` id on the dashboard.
3. Expose the API so Razorpay can reach it: `cloudflared tunnel --url http://localhost:4000`. Set `API_URL` to that URL.
4. Razorpay → Webhooks → `{API_URL}/api/webhooks/razorpay`, with events `payment.captured`, `payment.failed`, `refund.processed` and `payment.dispute.created`. Put the webhook secret in `RAZORPAY_WEBHOOK_SECRET`.

## Production

See **[DEPLOY.md](DEPLOY.md)**. It's one `docker compose -f docker-compose.prod.yml up -d --build` behind Caddy (automatic HTTPS). The production-readiness work (config validation, migrations, CSRF/bot protection, security headers, graceful shutdown, Docker, CI) is described in [plan1.md](plan1.md).

Schema changes: edit `apps/server/src/db/schema.ts`, run `pnpm --filter @ownstream/server db:generate`, and commit the new SQL file in `apps/server/drizzle/`. It's applied automatically on the next boot.

## Layout

```
apps/server     Fastify: REST API, webhooks, WebSocket gateway, reconciliation job
  src/payments    PaymentProvider interface + mock + Razorpay (Route split payments)
  src/tips        tip state machine (the only code that marks money as paid)
  src/realtime    per-creator alert queue → OBS overlays
  src/moderation  profanity / link / phone filter (English, Hinglish, Devanagari)
  scripts/e2e.ts  end-to-end suite
apps/web        Next.js: tip page, mock checkout, dashboard, OBS overlays
packages/shared types, zod schemas, money helpers, state machine
```
