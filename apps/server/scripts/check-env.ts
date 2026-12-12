/**
 * Pre-deploy check: validates an env file with the exact rules the server applies at boot,
 * and flags leftover template placeholders. Prints key names only, never values.
 *   pnpm check:env                  (checks .env.production)
 *   pnpm check:env path/to/file
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadConfig } from "../src/config";

const file = resolve(process.cwd(), "../..", process.argv[2] ?? ".env.production");
const env: Record<string, string> = {};
for (const line of readFileSync(file, "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]!] = m[2]!.trim();
}
env.NODE_ENV = "production";

let ok = true;
if (env.DEMO_MODE === "true") console.log("🧪 DEMO_MODE: simulated payments, login codes in server logs only");
try {
  loadConfig(env);
  console.log("✅ Server config is valid for production");
} catch (e) {
  ok = false;
  console.log(`❌ ${(e as Error).message}`);
}

const placeholder = /xxxx|change-me/;
const leftovers = Object.entries(env).filter(([, v]) => placeholder.test(v)).map(([k]) => k);
if (leftovers.length) {
  ok = false;
  console.log(`❌ Still template placeholders: ${leftovers.join(", ")}`);
}
const legal = ["LEGAL_ENTITY_NAME", "SUPPORT_EMAIL", "SUPPORT_PHONE", "LEGAL_ADDRESS"].filter((k) => !env[k]);
if (legal.length) console.log(`⚠️  Legal pages incomplete (the payment gateway's KYC checks these): ${legal.join(", ")}`);
if (!env.SENTRY_DSN) console.log("ℹ️  SENTRY_DSN empty: errors only go to logs (optional)");
if (env.DATABASE_URL && env.POSTGRES_PASSWORD && !env.DATABASE_URL.includes(env.POSTGRES_PASSWORD)) {
  ok = false;
  console.log("❌ DATABASE_URL doesn't contain POSTGRES_PASSWORD (bundled Postgres won't accept the login)");
}
process.exit(ok ? 0 : 1);
