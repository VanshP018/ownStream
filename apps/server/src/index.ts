import { fileURLToPath } from "node:url";
import { buildApp } from "./app";
import { ConfigError, loadConfig } from "./config";
import { runMigrations } from "./db/client";
import { flushErrorReporting, initErrorReporting, reportError } from "./errors";

let config;
try {
  config = loadConfig();
} catch (err) {
  // Print the full list of config problems and exit non-zero so the deploy fails visibly.
  console.error(err instanceof ConfigError ? err.message : err);
  process.exit(1);
}

await initErrorReporting({ dsn: config.sentryDsn, environment: config.nodeEnv, release: process.env.APP_VERSION });
const { app, ctx } = await buildApp(config);

process.on("unhandledRejection", (err) => {
  app.log.error({ err }, "unhandled rejection");
  reportError(err, { kind: "unhandledRejection" });
});

if (config.migrateOnBoot) {
  // Works from src/ (tsx) and dist/ (bundled): both sit next to apps/server/drizzle.
  const folder = fileURLToPath(new URL("../drizzle", import.meta.url));
  await runMigrations(ctx.sql, ctx.db, folder);
  app.log.info("database migrations up to date");
}

try {
  await app.listen({ port: config.port, host: "0.0.0.0" });
  app.log.info(`OwnStream server on :${config.port} (env: ${config.nodeEnv}${config.mockPayments ? ", simulated payments enabled" : ""})`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

let shuttingDown = false;
for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.log.info({ sig }, "shutting down");
    // Hard stop if something hangs; Docker sends SIGKILL after its own grace period anyway.
    const force = setTimeout(() => process.exit(1), 15_000);
    force.unref();
    try {
      await app.close(); // stops accepting, closes overlays (1012), waits for in-flight requests, closes DB
      await flushErrorReporting();
      process.exit(0);
    } catch (err) {
      app.log.error({ err }, "error during shutdown");
      process.exit(1);
    }
  });
}
