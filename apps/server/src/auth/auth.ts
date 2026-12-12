import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { and, count, desc, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Db } from "../db/client";
import {
  alertSettings,
  creators,
  loginCodes,
  moderationSettings,
  overlayTokens,
  sessions,
  tipPages,
  type Creator,
} from "../db/schema";

export const SESSION_COOKIE = "os_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60_000;
const CODE_TTL_MS = 10 * 60_000;
const MAX_CODE_ATTEMPTS = 5;
/** Codes per email per hour: stops mailbox flooding and multiplying guess attempts. */
const MAX_CODES_PER_HOUR = 5;

export class TooManyCodesError extends Error {
  constructor() {
    super("Too many login codes requested. Try again in an hour.");
  }
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export function newOverlayToken(): string {
  return `ovl_${nanoid(32)}`;
}

export class AuthService {
  constructor(
    private db: Db,
    private opts: {
      isProd: boolean;
      /** Return the code in the API response (dev only, when emails aren't actually sent). */
      exposeCode: boolean;
      sendCode: (email: string, code: string) => Promise<void>;
    },
  ) {}

  async requestCode(email: string): Promise<{ devCode?: string }> {
    const [recent] = await this.db
      .select({ n: count() })
      .from(loginCodes)
      .where(and(eq(loginCodes.email, email), gt(loginCodes.createdAt, new Date(Date.now() - 60 * 60_000))));
    if ((recent?.n ?? 0) >= MAX_CODES_PER_HOUR) throw new TooManyCodesError();

    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await this.db.insert(loginCodes).values({
      email,
      codeHash: sha256(`${email}:${code}`),
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    });
    await this.opts.sendCode(email, code);
    return this.opts.exposeCode && !this.opts.isProd ? { devCode: code } : {};
  }

  /** Housekeeping: drop expired sessions and login codes older than a day. */
  async purgeExpired(): Promise<{ sessions: number; codes: number }> {
    const now = new Date();
    const s = await this.db.delete(sessions).where(lt(sessions.expiresAt, now)).returning({ t: sessions.tokenHash });
    const c = await this.db
      .delete(loginCodes)
      .where(or(lt(loginCodes.expiresAt, new Date(now.getTime() - 24 * 60 * 60_000)), lt(loginCodes.createdAt, new Date(now.getTime() - 24 * 60 * 60_000))))
      .returning({ id: loginCodes.id });
    return { sessions: s.length, codes: c.length };
  }

  /** Verifies the code, creates the creator on first login, returns a raw session token. */
  async verifyCode(email: string, code: string): Promise<{ sessionToken: string; creator: Creator } | null> {
    const [row] = await this.db
      .select()
      .from(loginCodes)
      .where(and(eq(loginCodes.email, email), isNull(loginCodes.consumedAt), gt(loginCodes.expiresAt, new Date())))
      .orderBy(desc(loginCodes.createdAt))
      .limit(1);
    if (!row || row.attempts >= MAX_CODE_ATTEMPTS) return null;

    // Claim an attempt atomically BEFORE comparing: parallel guesses each need their own increment,
    // so firing many requests at once can't get more than MAX_CODE_ATTEMPTS tries at a code.
    const [claimed] = await this.db
      .update(loginCodes)
      .set({ attempts: sql`${loginCodes.attempts} + 1` })
      .where(and(eq(loginCodes.id, row.id), lt(loginCodes.attempts, MAX_CODE_ATTEMPTS), isNull(loginCodes.consumedAt)))
      .returning({ id: loginCodes.id });
    if (!claimed) return null;

    const ok = timingSafeEqual(Buffer.from(row.codeHash), Buffer.from(sha256(`${email}:${code}`)));
    if (!ok) return null;
    // Single use, even if the right code is submitted twice at the same moment.
    const [consumed] = await this.db
      .update(loginCodes)
      .set({ consumedAt: new Date() })
      .where(and(eq(loginCodes.id, row.id), isNull(loginCodes.consumedAt)))
      .returning({ id: loginCodes.id });
    if (!consumed) return null;

    const creator = await this.db.transaction(async (tx) => {
      const [existing] = await tx.select().from(creators).where(eq(creators.email, email));
      if (existing) return existing;
      const [created] = await tx.insert(creators).values({ email }).returning();
      const id = created!.id;
      // Defaults for every per-creator settings table so the rest of the code can assume they exist.
      await tx.insert(tipPages).values({ creatorId: id });
      await tx.insert(alertSettings).values({ creatorId: id });
      await tx.insert(moderationSettings).values({ creatorId: id });
      await tx.insert(overlayTokens).values({ creatorId: id, token: newOverlayToken() });
      return created!;
    });

    const sessionToken = randomBytes(32).toString("base64url");
    await this.db.insert(sessions).values({
      tokenHash: sha256(sessionToken),
      creatorId: creator.id,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    });
    return { sessionToken, creator };
  }

  async creatorForSession(token: string | undefined): Promise<Creator | null> {
    if (!token) return null;
    const [row] = await this.db
      .select({ creator: creators })
      .from(sessions)
      .innerJoin(creators, eq(creators.id, sessions.creatorId))
      .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())));
    return row?.creator ?? null;
  }

  async logout(token: string | undefined) {
    if (token) await this.db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  }

  cookieOptions() {
    return {
      path: "/",
      httpOnly: true,
      sameSite: "lax" as const,
      secure: this.opts.isProd,
      maxAge: SESSION_TTL_MS / 1000,
    };
  }

  /** Fastify preHandler: 401 unless logged in; sets req.creator. */
  requireCreator = async (req: FastifyRequest, reply: FastifyReply) => {
    const creator = await this.creatorForSession(req.cookies[SESSION_COOKIE]);
    if (!creator) return reply.code(401).send({ error: "Not logged in" });
    req.creator = creator;
  };
}

declare module "fastify" {
  interface FastifyRequest {
    creator: Creator;
  }
}
