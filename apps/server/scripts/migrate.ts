/** One-off migration runner: `pnpm db:migrate` (the server also migrates on boot by default). */
import { fileURLToPath } from "node:url";
import { loadConfig } from "../src/config";
import { createDb, runMigrations } from "../src/db/client";

const config = loadConfig();
const { db, sql } = createDb(config.databaseUrl, { ssl: config.databaseSsl, max: 2 });
await runMigrations(sql, db, fileURLToPath(new URL("../drizzle", import.meta.url)));
await sql.end();
console.log("migrations applied");
