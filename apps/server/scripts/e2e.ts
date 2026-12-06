/**
 * End-to-end check of the core loop against a real server + Postgres (ownstream_test DB).
 * Run: pnpm e2e   (needs `docker compose up -d`)
 *
 * Phase 0 exit criterion: a payment shows up on the overlay within ~3s.
 */
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";
import type { ServerToOverlay } from "@ownstream/shared";
import { buildApp } from "../src/app";
import { loadConfig } from "../src/config";
import { createDb, runMigrations } from "../src/db/client";
import { reconcileOnce } from "../src/jobs/reconcile";
import { hmacSha256Hex } from "../src/payments/signature";

const PORT = 4100;
const API = `http://localhost:${PORT}`;
const TEST_DB = (process.env.DATABASE_URL ?? "postgres://ownstream:ownstream@localhost:5433/ownstream").replace(
  /\/[^/]+$/,
  "/ownstream_test",
);

process.env.DATABASE_URL = TEST_DB;
process.env.PAYMENT_PROVIDER = "mock";
process.env.PLATFORM_FEE_BPS = "500"; // 5% gateway + platform charges
process.env.API_URL = API;
process.env.PORT = String(PORT);

process.env.NODE_ENV = "test";
process.env.EMAIL_PROVIDER = "log";
process.env.WEB_URL = "http://localhost:3000";

// Fresh schema built from the real migration files (exactly what production runs).
{
  const { db, sql } = createDb(TEST_DB, { max: 2 });
  await sql.unsafe("drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;");
  await runMigrations(sql, db, fileURLToPath(new URL("../drizzle", import.meta.url)));
  await sql.end();
}

const config = loadConfig();
// Fake Turnstile: the token "bot" fails, anything else (or nothing) passes. The real verifier
// is unit-tested in src/auth/turnstile.test.ts.
const { app, ctx } = await buildApp(config, {
  logger: false,
  jobs: false,
  verifyHuman: async (token) => token !== "bot",
});
await app.listen({ port: PORT, host: "127.0.0.1" });

let passed = 0;
async function step(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ✅ ${name}`);
  } catch (err) {
    console.error(`  ❌ ${name}`);
    console.error(err);
    await app.close();
    process.exit(1);
  }
}

let cookie = "";
async function api<T = any>(
  method: string,
  path: string,
  body?: unknown,
  expectStatus = 200,
  extraHeaders: Record<string, string> = {},
): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { ...(body !== undefined ? { "content-type": "application/json" } : {}), cookie, ...extraHeaders },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0]!;
  const json = await res.json().catch(() => ({}));
  assert.equal(res.status, expectStatus, `${method} ${path} → ${res.status} ${JSON.stringify(json)}`);
  return json as T;
}

/** Overlay client that records alerts and auto-acks them like the real overlay does. */
function connectOverlay(token: string, opts: { autoAck?: boolean } = {}) {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws?token=${token}`);
  const alerts: { tipId: string; message: string; name: string; media: string | null; at: number }[] = [];
  const waiters: (() => void)[] = [];
  let closeCode: number | null = null;
  ws.on("message", (raw) => {
    const msg = JSON.parse(String(raw)) as ServerToOverlay;
    if (msg.type === "alert.show") {
      alerts.push({ tipId: msg.alert.tipId, message: msg.alert.message, name: msg.alert.name, media: msg.alert.media, at: Date.now() });
      if (opts.autoAck !== false) {
        setTimeout(() => ws.send(JSON.stringify({ type: "alert.ack", tipId: msg.alert.tipId, state: "shown" })), 20);
      }
      waiters.splice(0).forEach((w) => w());
    }
  });
  ws.on("close", (code) => (closeCode = code));
  return {
    ws,
    alerts,
    get closeCode() {
      return closeCode;
    },
    opened: new Promise<void>((r) => ws.once("open", () => r())),
    async waitForAlert(n: number, timeoutMs = 3000) {
      const deadline = Date.now() + timeoutMs;
      while (alerts.length < n) {
        const left = deadline - Date.now();
        if (left <= 0) throw new Error(`expected ${n} alerts, got ${alerts.length}`);
        await new Promise<void>((r) => {
          waiters.push(r);
          setTimeout(r, left);
        });
      }
    },
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function tipStatus(tipId: string) {
  const [row] = await ctx.db.execute<{ status: string }>(`select status from tips where id = '${tipId}'` as any);
  return row?.status;
}

console.log("\nOwnStream e2e\n");

let overlayToken = "";
await step("creator logs in with email OTP, picks handle, activates payouts", async () => {
  const { devCode } = await api("POST", "/api/auth/request-code", { email: "creator@example.com" });
  assert.match(devCode, /^\d{6}$/);
  await api("POST", "/api/auth/verify", { email: "creator@example.com", code: "000000" === devCode ? "111111" : "000000" }, 401);
  const v = await api("POST", "/api/auth/verify", { email: "creator@example.com", code: devCode });
  assert.equal(v.needsOnboarding, true);
  await api("POST", "/api/me/handle", { handle: "testcreator", displayName: "Test Creator" });
  const page = await api("GET", "/api/c/testcreator");
  assert.equal(page.acceptingTips, false);
  await api("POST", "/api/c/testcreator/tips", { amountMinor: 10000 }, 409);
  await api("POST", "/api/me/payouts/onboard", {});
  const me = await api("GET", "/api/me");
  overlayToken = me.urls.alertsOverlay.split("/").pop();
  assert.ok(overlayToken.startsWith("ovl_"));
});

await step("rejects invalid overlay tokens", async () => {
  const bad = connectOverlay("ovl_nope");
  await sleep(300);
  assert.equal(bad.closeCode, 4003);
});

const overlay = connectOverlay(overlayToken);
await overlay.opened;

await step("tip page validates input server-side", async () => {
  await api("POST", "/api/c/testcreator/tips", { amountMinor: 500 }, 400); // below ₹10 min
  await api("POST", "/api/c/testcreator/tips", { amountMinor: 10000, message: "x".repeat(201) }, 400);
  await api("POST", "/api/c/nobody/tips", { amountMinor: 10000 }, 404);
});

let firstTip = { tipId: "", orderId: "" };
await step("PHASE 0: payment → signed webhook → overlay alert in < 3s", async () => {
  const t = await api("POST", "/api/c/testcreator/tips", { amountMinor: 10000, name: "Rahul", message: "Great stream bhai!" });
  firstTip = { tipId: t.tipId, orderId: t.checkout.url.split("/").pop() };
  assert.equal(await tipStatus(t.tipId), "pending_payment");
  // Paying in the browser alone must not trigger anything.
  await sleep(200);
  assert.equal(overlay.alerts.length, 0);

  const paidAt = Date.now();
  await api("POST", `/api/dev/orders/${firstTip.orderId}/pay`, { outcome: "success" });
  await overlay.waitForAlert(1);
  const latency = overlay.alerts[0]!.at - paidAt;
  assert.ok(latency < 3000, `latency ${latency}ms`);
  assert.equal(overlay.alerts[0]!.message, "Great stream bhai!");
  console.log(`     payment → overlay latency: ${latency}ms`);
  await sleep(200);
  assert.equal(await tipStatus(t.tipId), "shown");
  const s = await api("GET", `/api/tips/${t.tipId}/status`);
  assert.equal(s.status, "shown");
});

await step("duplicate webhook is a no-op; forged signature is rejected", async () => {
  const body = JSON.stringify({
    id: "evt_dupe_test",
    event: "payment.captured",
    payment: { id: "mock_pay_other", order_id: firstTip.orderId, amount: 10000, currency: "INR" },
  });
  const sig = hmacSha256Hex(config.mockWebhookSecret, body);
  const forged = await fetch(`${API}/api/webhooks/mock`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-mock-signature": "00".repeat(32) },
    body,
  });
  assert.equal(forged.status, 400);
  // Same order paid again by a different payment id → flagged, not double-shown.
  const res = await fetch(`${API}/api/webhooks/mock`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-mock-signature": sig },
    body,
  });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, false);
  await sleep(300);
  assert.equal(overlay.alerts.length, 1);
});

await step("tampered amount in webhook does not mark the tip paid", async () => {
  const t = await api("POST", "/api/c/testcreator/tips", { amountMinor: 50000, name: "Cheat" });
  const orderId = t.checkout.url.split("/").pop();
  const body = JSON.stringify({
    id: "evt_tamper",
    event: "payment.captured",
    payment: { id: "mock_pay_tamper", order_id: orderId, amount: 100, currency: "INR" },
  });
  await fetch(`${API}/api/webhooks/mock`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-mock-signature": hmacSha256Hex(config.mockWebhookSecret, body) },
    body,
  });
  assert.equal(await tipStatus(t.tipId), "pending_payment");
});

await step("abusive message is held; shows only after creator approves (with masking)", async () => {
  const t = await api("POST", "/api/c/testcreator/tips", { amountMinor: 10000, name: "Troll", message: "tu chutiya hai" });
  await api("POST", `/api/dev/orders/${t.checkout.url.split("/").pop()}/pay`, { outcome: "success" });
  await sleep(500);
  assert.equal(await tipStatus(t.tipId), "held");
  assert.equal(overlay.alerts.length, 1);
  const viewer = await api("GET", `/api/tips/${t.tipId}/status`);
  assert.equal(viewer.status, "received"); // moderation is invisible to the viewer
  const stats = await api("GET", "/api/me/stats");
  assert.equal(stats.heldCount, 1);
  await api("POST", `/api/me/tips/${t.tipId}/approve`);
  await overlay.waitForAlert(2);
  assert.ok(!overlay.alerts[1]!.message.includes("chutiya"));
});

await step("failed payment never alerts", async () => {
  const t = await api("POST", "/api/c/testcreator/tips", { amountMinor: 10000, message: "won't show" });
  await api("POST", `/api/dev/orders/${t.checkout.url.split("/").pop()}/pay`, { outcome: "fail" });
  await sleep(300);
  assert.equal(await tipStatus(t.tipId), "failed");
  assert.equal(overlay.alerts.length, 2);
});

await step("lost webhook is recovered by the reconciliation job", async () => {
  const t = await api("POST", "/api/c/testcreator/tips", { amountMinor: 20000, name: "Ghost", message: "webhook got lost" });
  await api("POST", `/api/dev/orders/${t.checkout.url.split("/").pop()}/pay`, { outcome: "success", deliverWebhook: false });
  await sleep(300);
  assert.equal(await tipStatus(t.tipId), "pending_payment");
  const r = await reconcileOnce({
    db: ctx.db, provider: ctx.provider, tips: ctx.tips, reconcileAfterMs: 0, expireAfterMs: 60_000, log: { info() {}, error() {} },
  });
  assert.equal(r.paid, 1);
  await overlay.waitForAlert(3);
  assert.equal(overlay.alerts[2]!.message, "webhook got lost");
});

await step("tips paid while OBS is closed play in order when the overlay reconnects", async () => {
  await sleep(150); // let the previous alert's ack land (an un-acked alert would correctly replay)
  overlay.ws.close();
  await sleep(200);
  const ids: string[] = [];
  for (const msg of ["offline one", "offline two"]) {
    const t = await api("POST", "/api/c/testcreator/tips", { amountMinor: 10000, message: msg });
    await api("POST", `/api/dev/orders/${t.checkout.url.split("/").pop()}/pay`, { outcome: "success" });
    ids.push(t.tipId);
  }
  await sleep(300);
  assert.equal(await tipStatus(ids[0]!), "queued");
  const again = connectOverlay(overlayToken);
  await again.waitForAlert(2);
  assert.deepEqual(again.alerts.map((a) => a.message), ["offline one", "offline two"]);
  await sleep(150);
  assert.equal(await tipStatus(ids[1]!), "shown");
  again.ws.close();
});

await step("only one alert on screen at a time; next plays after ack", async () => {
  const slow = connectOverlay(overlayToken, { autoAck: false });
  await slow.opened;
  for (const msg of ["burst 1", "burst 2"]) {
    const t = await api("POST", "/api/c/testcreator/tips", { amountMinor: 10000, message: msg });
    await api("POST", `/api/dev/orders/${t.checkout.url.split("/").pop()}/pay`, { outcome: "success" });
  }
  await slow.waitForAlert(1);
  await sleep(400);
  assert.equal(slow.alerts.length, 1);
  slow.ws.send(JSON.stringify({ type: "alert.ack", tipId: slow.alerts[0]!.tipId, state: "shown" }));
  await slow.waitForAlert(2);
  assert.equal(slow.alerts[1]!.message, "burst 2");
  slow.ws.send(JSON.stringify({ type: "alert.ack", tipId: slow.alerts[1]!.tipId, state: "shown" }));
  await sleep(100);
  slow.ws.close();
});

await step("socket closed during auth doesn't leak; dropped overlay's alert is re-delivered at once", async () => {
  // OBS reload / React dev double-mount: connect and close while the server is checking the token.
  for (let i = 0; i < 3; i++) {
    const ghost = new WebSocket(`ws://localhost:${PORT}/ws?token=${overlayToken}`);
    ghost.on("open", () => ghost.close());
  }
  await sleep(400);
  assert.equal((await api("GET", "/api/me/overlay/status")).overlaysConnected, 0);

  const a = connectOverlay(overlayToken, { autoAck: false });
  await a.opened;
  const t = await api("POST", "/api/c/testcreator/tips", { amountMinor: 10000, message: "survives a crash" });
  await api("POST", `/api/dev/orders/${t.checkout.url.split("/").pop()}/pay`, { outcome: "success" });
  await a.waitForAlert(1);
  const b = connectOverlay(overlayToken);
  await b.opened;
  await sleep(200);
  assert.equal(b.alerts.length, 0, "second overlay must not get a duplicate while the first shows it");
  a.ws.close(); // overlay A crashes mid-alert without acking
  await b.waitForAlert(1, 1500); // not after the 28s ack timeout
  assert.equal(b.alerts[0]!.message, "survives a crash");
  await sleep(150);
  assert.equal(await tipStatus(t.tipId), "shown");
  b.ws.close();
});

await step("test alert button + rotating a leaked overlay URL", async () => {
  const o = connectOverlay(overlayToken);
  await o.opened;
  await api("POST", "/api/me/overlay/test-alert");
  await o.waitForAlert(1);
  assert.ok(o.alerts[0]!.tipId.startsWith("test_"));
  await api("POST", "/api/me/overlay/rotate");
  await sleep(300);
  assert.equal(o.closeCode, 4003);
  const me = await api("GET", "/api/me");
  assert.notEqual(me.urls.alertsOverlay.split("/").pop(), overlayToken);
});

await step("production hardening: CSRF origin check, bot check, per-email code limit, readiness", async () => {
  // Cross-site POST with the victim's cookie is refused; our own origin is fine.
  await api("POST", "/api/me/overlay/rotate", undefined, 403, { origin: "https://evil.example" });
  await api("PUT", "/api/me/moderation", { mode: "auto", profanityFilter: true, stripLinks: true, blockedWords: [] }, 200, {
    origin: "http://localhost:3000",
  });
  // Turnstile failure blocks tip creation before any gateway order is made.
  await api("POST", "/api/c/testcreator/tips", { amountMinor: 10000, turnstileToken: "bot" }, 403);
  // Max 5 codes per email per hour.
  // (Each request from a different client IP, so it's the per-email rule firing, not the per-IP one.)
  const fromIp = (i: number) => ({ "x-forwarded-for": `10.0.0.${i}` });
  for (let i = 0; i < 5; i++) await api("POST", "/api/auth/request-code", { email: "flood@example.com" }, 200, fromIp(i));
  const blocked = await api("POST", "/api/auth/request-code", { email: "flood@example.com" }, 429, fromIp(9));
  assert.match(blocked.error, /Too many/);
  // Health/readiness + security headers.
  const ready = await fetch(`${API}/ready`);
  assert.equal(ready.status, 200);
  assert.equal(ready.headers.get("x-content-type-options"), "nosniff");
  assert.ok(ready.headers.get("x-request-id"));
  const page = await fetch(`${API}/api/c/testcreator`);
  assert.equal(page.headers.get("cache-control"), "no-store");
  assert.equal((await page.json()).turnstileSiteKey, null);
});

await step("dashboard stats add up (gross & 5% charges)", async () => {
  const s = await api("GET", "/api/me/stats");
  // shown: 100 + 100(approved) + 200(reconciled) + 100 + 100 + 100 + 100 + 100(crash) = ₹900
  assert.equal(s.allTime.count, 8);
  assert.equal(s.allTime.grossMinor, 90000);
  assert.equal(s.allTime.feeMinor, 4500);
});

await step("analytics: range totals match stats; every hour bucketed; previous period compared", async () => {
  const from = new Date(Date.now() - 24 * 3600_000).toISOString();
  const to = new Date(Date.now() + 3600_000).toISOString();
  const q = (tz: string) => `/api/me/analytics?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&tz=${encodeURIComponent(tz)}`;
  const a = await api("GET", q("Asia/Kolkata"));
  assert.equal(a.granularity, "hour");
  assert.deepEqual(a.totals, { count: 8, grossMinor: 90000, feeMinor: 4500, netMinor: 85500 });
  assert.equal(a.previous.count, 0);
  assert.ok(a.series.length >= 25 && a.series.length <= 27, `buckets ${a.series.length}`);
  assert.equal(a.series.reduce((n: number, s: any) => n + s.grossMinor, 0), 90000);
  assert.ok(a.bySource.length >= 1);
  // Unknown time zone falls back to the server's; bad ranges are refused.
  assert.equal((await api("GET", q("Mars/Phobos"))).totals.count, 8);
  await api("GET", `/api/me/analytics?from=${to}&to=${from}`, undefined, 400);
});

await step("payouts: withdrawing needs a verified bank account; bank details are validated", async () => {
  const w = await api("POST", "/api/me/payouts/withdraw", undefined, 409);
  assert.match(w.error, /bank account/);
  const good = { beneficiaryName: "Test Creator", accountNumber: "50100123454821", ifsc: "HDFC0001234", pan: "ABCPE1234F" };
  await api("PUT", "/api/me/payouts/bank", { ...good, ifsc: "HDFC1234" }, 400);
  await api("PUT", "/api/me/payouts/bank", { ...good, pan: "ABCDE1234F" }, 400); // company PAN, not personal
  await api("PUT", "/api/me/payouts/bank", { ...good, accountNumber: "12ab" }, 400);
  const s = await api("PUT", "/api/me/payouts/bank", good);
  assert.equal(s.bank.last4, "4821");
  assert.equal(s.bank.ifsc, "HDFC0001234");
  // Only the last 4 digits are stored on our side; the full number went to the gateway.
  const [row] = await ctx.db.execute<Record<string, unknown>>(`select * from payout_accounts` as any);
  assert.ok(!JSON.stringify(row).includes("50100123454821"));
});

await step("payouts: available balance = creator share of every paid tip (held at the gateway)", async () => {
  const s = await api("GET", "/api/me/payouts");
  // 8 paid tips, ₹900 gross, 5% charges (₹45) → ₹855 to the creator
  assert.equal(s.availableTips, 8);
  assert.equal(s.availableMinor, 85500);
  // gross − fee = what the creator gets
  assert.equal(s.availableGrossMinor, 90000);
  assert.equal(s.availableFeeMinor, 4500);
  assert.equal(s.availableGrossMinor - s.availableFeeMinor, s.availableMinor);
  assert.equal(s.paidOutMinor, 0);
});

await step("payouts: two withdraw clicks at once → exactly one withdrawal, nothing paid twice", async () => {
  const hit = () => fetch(`${API}/api/me/payouts/withdraw`, { method: "POST", headers: { cookie } });
  const [a, b] = await Promise.all([hit(), hit()]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  const ok = (await (a.status === 200 ? a : b).json()) as any;
  assert.equal(ok.withdrawal.amountMinor, 85500);
  assert.equal(ok.withdrawal.tipCount, 8);
  assert.equal(ok.withdrawal.status, "paid"); // mock gateway settles on release
  assert.equal(ok.summary.availableMinor, 0);
  assert.equal(ok.summary.paidOutMinor, 85500);
  const [wc] = await ctx.db.execute<{ n: number }>(`select count(*)::int as n from withdrawals` as any);
  assert.equal(wc?.n, 1);
  const [hc] = await ctx.db.execute<{ held: number }>(
    `select count(*)::int as held from tips where settlement = 'held' and status in ('paid','held','queued','shown','skipped','rejected')` as any,
  );
  assert.equal(hc?.held, 0);
});

await step("payouts: nothing left → withdraw refused; a new tip becomes available", async () => {
  const none = await api("POST", "/api/me/payouts/withdraw", undefined, 409);
  assert.match(none.error, /Nothing to withdraw/);
  const t = await api("POST", "/api/c/testcreator/tips", { amountMinor: 50000, name: "Aman" });
  await api("POST", `/api/dev/orders/${t.checkout.url.split("/").pop()}/pay`, { outcome: "success" });
  await sleep(300);
  const s = await api("GET", "/api/me/payouts");
  assert.equal(s.availableMinor, 47500); // ₹500 − 5%
  assert.equal(s.availableTips, 1);
});

await step("payouts: refunded tips are never withdrawable", async () => {
  const t = await api("POST", "/api/c/testcreator/tips", { amountMinor: 20000, name: "Refundme" });
  await api("POST", `/api/dev/orders/${t.checkout.url.split("/").pop()}/pay`, { outcome: "success" });
  await sleep(300);
  assert.equal((await api("GET", "/api/me/payouts")).availableMinor, 47500 + 19000);
  const [row] = await ctx.db.execute<{ pid: string }>(`select gateway_payment_id as pid from tips where id = '${t.tipId}'` as any);
  await ctx.tips.handleRefund(row!.pid, "webhook");
  assert.equal((await api("GET", "/api/me/payouts")).availableMinor, 47500);
});

await step("payouts: changing the bank keeps the same linked account", async () => {
  const before = (await api("GET", "/api/me")).payout.accountId;
  const s = await api("PUT", "/api/me/payouts/bank", {
    beneficiaryName: "Test Creator",
    accountNumber: "000111222333",
    ifsc: "ICIC0004321",
    pan: "ABCPE1234F",
  });
  assert.equal(s.bank.last4, "2333");
  assert.equal((await api("GET", "/api/me")).payout.accountId, before);
});

await step("stickers & GIFs: validated, stored, and sent to the overlay", async () => {
  const viewer = { "x-forwarded-for": "10.0.9.9" }; // its own rate-limit bucket, like a separate viewer
  const tip = (body: Record<string, unknown>, status = 200) => api("POST", "/api/c/testcreator/tips", body, status, viewer);
  await tip({ amountMinor: 10000, media: "not-a-sticker" }, 400);
  const page = await api("GET", "/api/c/testcreator");
  assert.equal(page.mediaEnabled, true);
  assert.equal(page.mediaMinAmountMinor, 0);

  // The original overlay link was rotated above, so connect with the current one. Tips paid while no
  // overlay was open replay first, so wait for this tip's alert specifically.
  const fresh = connectOverlay((await api("GET", "/api/me")).urls.alertsOverlay.split("/").pop());
  await fresh.opened;
  const t = await tip({ amountMinor: 10000, name: "Gifty", message: "hype!", media: "gif-hype" });
  await api("POST", `/api/dev/orders/${t.checkout.url.split("/").pop()}/pay`, { outcome: "success" });
  for (let n = 1; !fresh.alerts.some((x) => x.tipId === t.tipId); n++) await fresh.waitForAlert(n, 5000);
  assert.equal(fresh.alerts.find((x) => x.tipId === t.tipId)?.media, "gif-hype");
  fresh.ws.close();
  const { tips: list } = await api("GET", "/api/me/tips?limit=5");
  assert.equal(list.find((x: { id: string }) => x.id === t.tipId)?.media, "gif-hype");

  // Creator controls: a minimum amount, and an off switch.
  const me = await api("GET", "/api/me");
  const base = {
    displayName: me.creator.displayName,
    bio: me.creator.bio,
    minAmountMinor: me.tipPage.minAmountMinor,
    presetAmountsMinor: me.tipPage.presetAmountsMinor,
    messageMaxLen: me.tipPage.messageMaxLen,
    allowAnonymous: me.tipPage.allowAnonymous,
  };
  await api("PUT", "/api/me/tip-page", { ...base, mediaEnabled: true, mediaMinAmountMinor: 20000 });
  await tip({ amountMinor: 10000, media: "kiss" }, 400);
  await tip({ amountMinor: 20000, media: "kiss" });
  await api("PUT", "/api/me/tip-page", { ...base, mediaEnabled: false, mediaMinAmountMinor: 0 });
  assert.equal((await api("GET", "/api/c/testcreator")).mediaEnabled, false);
  await tip({ amountMinor: 50000, media: "kiss" }, 400);
  await tip({ amountMinor: 10000 }); // tips without one still work
  await api("PUT", "/api/me/tip-page", { ...base, mediaEnabled: true, mediaMinAmountMinor: 0 });
});

await app.close();
console.log(`\n${passed} checks passed\n`);
process.exit(0);
