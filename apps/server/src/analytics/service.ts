import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { tips } from "../db/schema";

/** Tip statuses where money was actually received (refunded / disputed tips don't count). */
const PAID_STATUSES = ["paid", "held", "queued", "shown", "skipped", "rejected"] as const;

export type Granularity = "hour" | "day" | "month";

export interface Totals {
  count: number;
  grossMinor: number;
  feeMinor: number;
  netMinor: number;
}

export interface Analytics {
  from: string;
  to: string;
  granularity: Granularity;
  totals: Totals;
  /** Same-length period immediately before `from`, for the "vs previous period" deltas. */
  previous: Totals;
  /** One point per hour/day/month in the range (empty buckets included), labelled in the viewer's time zone. */
  series: { bucket: string; grossMinor: number; count: number }[];
  bySource: { source: string; grossMinor: number; count: number }[];
  topSupporters: { name: string; grossMinor: number; count: number }[];
}

/** Hourly for ≤ 2 days, daily for ≤ ~3 months, monthly beyond. */
export function pickGranularity(from: Date, to: Date): Granularity {
  const days = (to.getTime() - from.getTime()) / 86_400_000;
  return days <= 2 ? "hour" : days <= 93 ? "day" : "month";
}

/** Money collected by a creator in [from, to), bucketed in `tz` (an IANA zone, validated by the caller). */
export async function creatorAnalytics(db: Db, creatorId: string, from: Date, to: Date, tz: string): Promise<Analytics> {
  const paidIn = (a: Date, b: Date) =>
    and(eq(tips.creatorId, creatorId), inArray(tips.status, [...PAID_STATUSES]), gte(tips.paidAt, a), lt(tips.paidAt, b));
  const totalsOf = async (a: Date, b: Date): Promise<Totals> => {
    const [r] = await db
      .select({
        count: sql<number>`count(*)::int`,
        grossMinor: sql<number>`coalesce(sum(${tips.amountMinor}), 0)::int`,
        feeMinor: sql<number>`coalesce(sum(${tips.platformFeeMinor}), 0)::int`,
      })
      .from(tips)
      .where(paidIn(a, b));
    const t = r ?? { count: 0, grossMinor: 0, feeMinor: 0 };
    return { ...t, netMinor: t.grossMinor - t.feeMinor };
  };

  const span = to.getTime() - from.getTime();
  const prevFrom = new Date(from.getTime() - span);
  const g = pickGranularity(from, to);
  const step = `1 ${g}`;

  const [totals, previous, series, bySource, topSupporters] = await Promise.all([
    totalsOf(from, to),
    totalsOf(prevFrom, from),
    // Every bucket in the range, so the chart has no gaps on quiet days.
    db.execute<{ bucket: string; gross: number; count: number }>(sql`
      with buckets as (
        select generate_series(
          date_trunc(${g}, ${from.toISOString()}::timestamptz at time zone ${tz}),
          date_trunc(${g}, (${to.toISOString()}::timestamptz - interval '1 millisecond') at time zone ${tz}),
          ${step}::interval
        ) as bucket
      )
      select to_char(b.bucket, 'YYYY-MM-DD"T"HH24:MI') as bucket,
             coalesce(sum(t.amount_minor), 0)::int as gross,
             count(t.id)::int as count
      from buckets b
      left join tips t
        on t.creator_id = ${creatorId}
       and t.status in ('paid','held','queued','shown','skipped','rejected')
       and t.paid_at >= ${from.toISOString()}::timestamptz
       and t.paid_at < ${to.toISOString()}::timestamptz
       and date_trunc(${g}, t.paid_at at time zone ${tz}) = b.bucket
      group by b.bucket
      order by b.bucket
    `),
    db
      .select({
        source: sql<string>`coalesce(${tips.source}, 'direct')`,
        grossMinor: sql<number>`sum(${tips.amountMinor})::int`,
        count: sql<number>`count(*)::int`,
      })
      .from(tips)
      .where(paidIn(from, to))
      .groupBy(sql`coalesce(${tips.source}, 'direct')`)
      .orderBy(desc(sql`sum(${tips.amountMinor})`)),
    db
      .select({
        name: tips.supporterName,
        grossMinor: sql<number>`sum(${tips.amountMinor})::int`,
        count: sql<number>`count(*)::int`,
      })
      .from(tips)
      .where(and(paidIn(from, to), sql`lower(${tips.supporterName}) <> 'anonymous'`))
      .groupBy(tips.supporterName)
      .orderBy(desc(sql`sum(${tips.amountMinor})`))
      .limit(5),
  ]);

  return {
    from: from.toISOString(),
    to: to.toISOString(),
    granularity: g,
    totals,
    previous,
    series: [...series].map((r) => ({ bucket: r.bucket, grossMinor: r.gross, count: r.count })),
    bySource,
    topSupporters,
  };
}
