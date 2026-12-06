import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "./schema";

export function createDb(url: string, opts: { ssl?: boolean; max?: number } = {}) {
  const sql = postgres(url, {
    max: opts.max ?? 10,
    ssl: opts.ssl ? "require" : undefined,
    idle_timeout: 30,
    connect_timeout: 10,
    // A runaway query must never pin a connection (and a webhook) forever.
    connection: { statement_timeout: 15_000, application_name: "ownstream-server" },
    onnotice: () => {},
  });
  const db = drizzle(sql, { schema });
  return { db, sql };
}

export type Db = ReturnType<typeof createDb>["db"];
export type Sql = ReturnType<typeof createDb>["sql"];

// Arbitrary constants identifying our advisory locks.
export const LOCKS = { migrate: 7_100_001, reconcile: 7_100_002, cleanup: 7_100_003, payouts: 7_100_004 } as const;

/**
 * (Pool must have ≥2 connections: one holds the lock, `fn` queries through the others.)
 * Runs `fn` only if this process wins the Postgres advisory lock, so a job never runs twice
 * even if two server instances are started by mistake. Returns null if someone else holds it.
 */
export async function withAdvisoryLock<T>(sql: Sql, key: number, fn: () => Promise<T>): Promise<T | null> {
  const conn = await sql.reserve();
  try {
    const [row] = await conn<{ locked: boolean }[]>`select pg_try_advisory_lock(${key}) as locked`;
    if (!row?.locked) return null;
    try {
      return await fn();
    } finally {
      await conn`select pg_advisory_unlock(${key})`;
    }
  } finally {
    conn.release();
  }
}

/**
 * Applies pending SQL migrations from `migrationsFolder`, serialised by an advisory lock.
 * Needs a pool of at least 2: one connection holds the lock while the migrator uses another.
 */
export async function runMigrations(sql: Sql, db: Db, migrationsFolder: string) {
  const conn = await sql.reserve();
  try {
    // Blocking lock: a second instance waits for the first to finish migrating.
    await conn`select pg_advisory_lock(${LOCKS.migrate})`;
    try {
      await migrate(db, { migrationsFolder });
    } finally {
      await conn`select pg_advisory_unlock(${LOCKS.migrate})`;
    }
  } finally {
    conn.release();
  }
}
