# Deploying OwnStream

Runbook for the production stack in `docker-compose.prod.yml`: Caddy (automatic HTTPS) in front of the Next.js web app and the Fastify API, with Postgres behind them. Architecture and rationale are in [plan1.md](plan1.md).

## 0. What you need

| | Where | Notes |
|---|---|---|
| A server | Any VPS with Docker (2 vCPU / 4 GB is plenty to start) | Hetzner, DigitalOcean, Lightsail… |
| A domain | DNS `A`/`AAAA` record → the server | Caddy gets the TLS certificate on first start |
| Razorpay | Live (or test) API keys, **Route** enabled | Activation needs the legal pages (step 4) |
| Resend | API key + verified sending domain | Login codes |
| Cloudflare Turnstile | Site key + secret key (free) | Bot / card-testing protection |
| Sentry | DSN (optional, recommended) | Error alerts |
| Postgres | Bundled container, or managed (recommended) | Managed = automatic backups + point-in-time restore |

## 1. First deploy

```bash
git clone <repo> /opt/ownstream && cd /opt/ownstream
cp .env.production.example .env.production
chmod 600 .env.production
$EDITOR .env.production            # fill in every value

docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml logs -f server    # watch it boot
```

On boot the server **validates its configuration**. If anything required is missing or unsafe (mock payments, http URLs, no email provider…), it exits and prints the full list of problems. It then **applies database migrations** and starts listening.

Check:

```bash
curl -s https://YOUR_DOMAIN/ready        # {"ok":true,"provider":"razorpay"}
curl -sI https://YOUR_DOMAIN/ | grep -i strict-transport
```

## 2. Razorpay setup

1. **Dashboard → Account & Settings → API Keys**: put the key id and secret in `.env.production`.
2. **Route**: enable it. For each creator, create a **linked account** (the creator completes KYC), then paste its `acc_…` id into the creator's dashboard.
3. **Webhooks**: add `https://YOUR_DOMAIN/api/webhooks/razorpay`
   - Events: `payment.captured`, `payment.failed`, `refund.processed`, `payment.dispute.created`
   - Secret → `RAZORPAY_WEBHOOK_SECRET`
4. Make one real ₹10 tip end to end, and confirm it shows in OBS and in the dashboard.

If a webhook is ever missed, the reconciliation job asks Razorpay about pending tips every minute, so tips still get confirmed.

## 3. Updating

```bash
cd /opt/ownstream && git pull
export APP_VERSION=$(git rev-parse --short HEAD)
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

The API restarts gracefully: overlays are told to reconnect (WebSocket code 1012), in-flight requests finish, and Razorpay retries any webhook that lands during the few seconds of restart. Queued alerts live in Postgres, so none are lost.

**Rollback:** check out the previous commit and run the same command. Migrations are forward-only, so before rolling back past a migration, restore the pre-deploy backup.

## 4. Legal pages (required for Razorpay activation)

`/terms`, `/privacy`, `/refunds` and `/contact` are built in. They read `LEGAL_ENTITY_NAME`, `SUPPORT_EMAIL`, `SUPPORT_PHONE`, `LEGAL_ADDRESS` and `GRIEVANCE_OFFICER` from the environment at runtime. **Have a lawyer review the text** before launch; it's a sensible starting point, not legal advice.

## 5. Backups

- **Managed Postgres:** turn on daily backups and PITR, and you're done.
- **Bundled Postgres:** schedule `deploy/backup.sh` nightly (it keeps 14 days), and copy the dumps off the box (rclone → S3/B2).
- **Test a restore** before launch, then quarterly:
  ```bash
  docker compose -f docker-compose.prod.yml --env-file .env.production exec -T postgres \
    pg_restore -U ownstream -d ownstream --clean --if-exists < /var/backups/ownstream/ownstream-XXXX.dump
  ```

## 6. Operations cheat-sheet

| Situation | What to check |
|---|---|
| "My tip didn't show" | Dashboard → tip status. `pending_payment` = Razorpay hasn't confirmed yet (reconcile retries every minute). `held` = moderation. `queued` = overlay offline, it'll play on reconnect. |
| Webhook errors | `docker compose logs server \| grep "webhook processing failed"`, and Sentry. The `webhook_log` table keeps every event with its error. |
| Overlay offline | Dashboard → OBS card status dot. Overlay URLs can be rotated if one leaks. |
| Login emails not arriving | Resend dashboard → logs; check `EMAIL_FROM` is on a verified domain. |
| Server won't start | `docker compose logs server`; config errors are listed one per line. |
| Health | `GET /health` (process up), `GET /ready` (DB reachable). Point an uptime monitor at `/ready`. |

## 7. Scaling notes

Run **one** `server` container: it holds each creator's live alert queue in memory and handles thousands of overlay connections. Background jobs are protected by Postgres advisory locks, so an accidental second instance won't double-process payments, but alerts could be shown twice. Scale vertically first; going horizontal needs Redis pub/sub (see plan1.md, "Not in this plan").
