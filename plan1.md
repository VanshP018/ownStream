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

---

## 1. Configuration & secrets
- [ ] **Validate env at boot with zod**: fail fast with a clear list of what's missing, instead of crashing mid-request.
- [ ] Production refuses unsafe settings: the mock provider, `WEB_URL` without https, a missing email provider, or a missing Razorpay webhook secret.
- [ ] `.env.production.example` documents every variable; secrets come only from the environment, never from the image.

## 2. Database
- [ ] **Versioned SQL migrations** (`drizzle-kit generate`, committed to git) instead of `db:push`. They run on boot under an advisory lock.
- [ ] TLS to managed Postgres (`DATABASE_SSL=require`), plus pool size and statement timeout settings.
- [ ] Backup guidance: use managed Postgres with PITR, or `deploy/backup.sh` (nightly `pg_dump`, 14-day retention) for self-hosting.

## 3. Security
- [ ] **Login codes by email** (Resend HTTP API). Codes are never logged or returned in production.
- [ ] Login brute-force limits: per-IP rate limit (exists), **max 5 codes per email per hour**, and 5 attempts per code (exists).
- [ ] **CSRF:** state-changing requests with a foreign `Origin` are rejected (in addition to the SameSite=Lax cookie and JSON-only bodies).
- [ ] **Bot / card-testing protection:** Cloudflare Turnstile on the tip form, verified server-side. The site key is served at runtime, so it isn't baked into the build.
- [ ] Correct client IPs behind Caddy (`TRUST_PROXY` hop count, not `true`), so rate limits can't be bypassed with a spoofed `X-Forwarded-For`.
- [ ] **Security headers:** CSP (allowing only Razorpay and Turnstile as third parties), HSTS, frame-ancestors none, nosniff, referrer-policy, permissions-policy.
- [ ] Body size limit (64 KB). Secrets, cookies and signatures are redacted from logs.
- [ ] Session hygiene: a cleanup job purges expired sessions and old login codes.

## 4. Payments
- [ ] Gateway calls time out (10s) and map to a friendly "Payment provider unavailable, try again" (502) instead of a hung request.
- [ ] The reconciliation job runs under an advisory lock (one runner even if two instances start).
- [ ] Razorpay go-live checklist in the runbook: live keys, Route activation, webhook events, and the legal pages Razorpay requires for KYC (§6).

## 5. Reliability & operations
- [ ] **Graceful shutdown:** stop accepting connections, tell overlays to reconnect (close code 1012), finish in-flight requests, close the DB pool.
- [ ] `/health` (liveness) and `/ready` (checks the DB), used by Docker healthchecks.
- [ ] Structured JSON logs with request ids (`x-request-id` echoed back).
- [ ] **Error tracking:** Sentry when `SENTRY_DSN` is set, covering unhandled errors and failed webhook processing.
- [ ] "Today" totals use the creator's timezone (IST), not the server's UTC midnight.

## 6. Web app
- [ ] Same-origin WebSocket URL derived at runtime (no build-time env per deployment).
- [ ] `error.tsx`, `not-found.tsx`, `robots.ts` (keeps overlays, dashboard and receipts out of search), and an app icon.
- [ ] **Legal pages Razorpay requires for activation:** Terms, Privacy, Refund & Cancellation, Contact. Business details come from env, and a lawyer must review the text before launch.
- [ ] Footer with policy links on the landing and tip pages.

## 7. Build, deploy, CI
- [ ] `server` Dockerfile: esbuild bundle, non-root user, migrations shipped, healthcheck.
- [ ] `web` Dockerfile: Next.js `output: "standalone"`, non-root user.
- [ ] `docker-compose.prod.yml` + `deploy/Caddyfile`: one command to deploy.
- [ ] GitHub Actions CI: typecheck → unit tests → e2e against Postgres → build both images.
- [ ] `DEPLOY.md` runbook: first deploy, updates, rollback, backups, Razorpay go-live, incident checks.

## 8. Verification (definition of done)
- [ ] All existing tests pass, and new e2e checks cover CSRF origin rejection, the per-email code limit, Turnstile enforcement, and readiness.
- [ ] Both production images build, and the full stack boots via `docker-compose.prod.yml` locally, passing a smoke test through Caddy (tip page, API, WebSocket, headers).
- [ ] Production config rejects the mock provider and missing secrets (tested).

## Not in this plan (next)
Horizontal scaling of the realtime gateway (Redis), an admin console for disputes and payouts, automated Razorpay Route onboarding via API, creator data export and account deletion, and load testing.
