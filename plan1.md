# OwnStream: Production readiness plan (plan1)

`plan.md` Phases 0–1 gave us a working MVP. This plan covers what has to be true before **real money and real viewers** touch it. Each item says *why* it matters and *how* it's done here.

**Target deployment:** one VPS (or any Docker host) running Docker Compose:

```
                 Internet (HTTPS only)
                        │
                 ┌──────▼──────┐  automatic TLS (Let's Encrypt), HSTS, gzip
                 │    Caddy    │
                 └──┬───────┬──┘
   /api/* /ws /health│       │ everything else
              ┌──────▼──┐ ┌──▼──────┐
              │ server  │ │   web   │  Next.js standalone
              │ Fastify │ │         │
              └────┬────┘ └─────────┘
                   │
              ┌────▼─────┐   managed Postgres recommended (backups + PITR);
              │ Postgres │   the compose file ships one for self-hosting
              └──────────┘
```

The browser sees **one origin** (`https://ownstream.in`), so cookies are first-party, there's no CORS, and the overlay WebSocket is `wss://ownstream.in/ws`.

**Conscious scaling limit:** the realtime gateway keeps each creator's live alert queue in memory, so the **API runs as a single instance**. One Node process handles thousands of overlay sockets. A restart takes a few seconds; overlays reconnect on their own, Razorpay retries webhooks, and no tip is lost because the queue of record is Postgres. Scaling out later means adding Redis pub/sub plus a per-creator lock (plan.md §6). Background jobs already use Postgres advisory locks, so running a second instance by mistake can't double-process anything.

> **Status (2026-12-06): implemented and verified.** Evidence is in §8. Still open: a real Razorpay test payment (needs your keys) and a lawyer review of the policy text.

---

## 1. Configuration & secrets
- [x] **Validate env at boot with zod**: fail fast with a clear list of what's missing, instead of crashing mid-request.
- [x] Production refuses unsafe settings: the mock provider, `WEB_URL` without https, a missing email provider, or a missing Razorpay webhook secret.
- [x] `.env.production.example` documents every variable; secrets come only from the environment, never from the image.

## 2. Database
- [x] **Versioned SQL migrations** (`drizzle-kit generate`, committed to git) instead of `db:push`. They run on boot under an advisory lock.
- [x] TLS to managed Postgres (`DATABASE_SSL=require`), plus pool size and statement timeout settings.
- [x] Backup guidance: use managed Postgres with PITR, or `deploy/backup.sh` (nightly `pg_dump`, 14-day retention) for self-hosting.

## 3. Security
- [x] **Login codes by email** (Resend HTTP API). Codes are never logged or returned in production.
- [x] Login brute-force limits: per-IP rate limit (exists), **max 5 codes per email per hour**, and 5 attempts per code (exists).
- [x] **CSRF:** state-changing requests with a foreign `Origin` are rejected (in addition to the SameSite=Lax cookie and JSON-only bodies).
- [x] **Bot / card-testing protection:** Cloudflare Turnstile on the tip form, verified server-side. The site key is served at runtime, so it isn't baked into the build.
- [x] Correct client IPs behind Caddy (`TRUST_PROXY` hop count, not `true`), so rate limits can't be bypassed with a spoofed `X-Forwarded-For`.
- [x] **Security headers:** CSP (allowing only Razorpay and Turnstile as third parties), HSTS, frame-ancestors none, nosniff, referrer-policy, permissions-policy.
- [x] Body size limit (64 KB). Secrets, cookies and signatures are redacted from logs.
- [x] Session hygiene: a cleanup job purges expired sessions and old login codes.

## 4. Payments
- [x] Gateway calls time out (10s) and map to a friendly "Payment provider unavailable, try again" (502) instead of a hung request.
- [x] The reconciliation job runs under an advisory lock (one runner even if two instances start).
- [x] Razorpay go-live checklist in the runbook: live keys, Route activation, webhook events, and the legal pages Razorpay requires for KYC (§6).

## 5. Reliability & operations
- [x] **Graceful shutdown:** stop accepting connections, tell overlays to reconnect (close code 1012), finish in-flight requests, close the DB pool.
- [x] `/health` (liveness) and `/ready` (checks the DB), used by Docker healthchecks.
- [x] Structured JSON logs with request ids (`x-request-id` echoed back).
- [x] **Error tracking:** Sentry when `SENTRY_DSN` is set, covering unhandled errors and failed webhook processing.
- [x] "Today" totals use the creator's timezone (IST), not the server's UTC midnight.

## 6. Web app
- [x] Same-origin WebSocket URL derived at runtime (no build-time env per deployment).
- [x] `error.tsx`, `not-found.tsx`, `robots.ts` (keeps overlays, dashboard and receipts out of search), and an app icon.
- [x] **Legal pages Razorpay requires for activation:** Terms, Privacy, Refund & Cancellation, Contact. Business details come from env, and a lawyer must review the text before launch.
- [x] Footer with policy links on the landing and tip pages.

## 7. Build, deploy, CI
- [x] `server` Dockerfile: esbuild bundle, non-root user, migrations shipped, healthcheck.
- [x] `web` Dockerfile: Next.js `output: "standalone"`, non-root user.
- [x] `docker-compose.prod.yml` + `deploy/Caddyfile`: one command to deploy.
- [x] GitHub Actions CI: typecheck → unit tests → e2e against Postgres → build both images.
- [x] `DEPLOY.md` runbook: first deploy, updates, rollback, backups, Razorpay go-live, incident checks.

## 8. Verification (definition of done)
- [x] All existing tests pass, and new e2e checks cover CSRF origin rejection, the per-email code limit, Turnstile enforcement, and readiness. *(27 unit tests, 15 e2e checks; e2e now builds its schema from the real migration files.)*
- [x] Both production images build, and the full stack boots via `docker-compose.prod.yml` locally, passing a smoke test through Caddy *(`DOMAIN=localhost`)*:
  - HSTS, CSP and other headers present; tip page server-rendered; legal pages read runtime env; `/dev/*` returns 404; robots.txt served.
  - A tip without a bot token gets 403. A tip with Cloudflare's test token passes the **real** Turnstile API, then fake Razorpay keys give a clean 502.
  - The overlay WebSocket works through Caddy's TLS. Restarting the server closes overlays with **1012** and the process exits 0.
  - Headless Chromium shows **zero CSP violations** on the tip page (Turnstile widget rendered), the overlay and login, checked against a positive control.
- [x] Production config rejects the mock provider and missing secrets (tested): a container started with an empty prod env exits, listing all 5 problems.

**Bugs found and fixed during verification:**
- `runMigrations` / `withAdvisoryLock` deadlocked with a 1-connection pool (the lock holder starved the migrator). Pool minimum is now 2, enforced by config.
- `@fastify/websocket`'s default shutdown closed overlays without a code (1005) before our hook ran. A custom `preClose` now sends 1012.

## Not in this plan (next)
Horizontal scaling of the realtime gateway (Redis), an admin console for disputes and payouts, automated Razorpay Route onboarding via API, creator data export and account deletion, and load testing.
