import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { creators, payoutAccounts, tips, withdrawals, type Withdrawal } from "../db/schema";
import type { BankDetails, PaymentProvider } from "../payments";

/** Tip statuses where the money has actually been received (refunded / disputed tips are excluded). */
const PAID_STATUSES = ["paid", "held", "queued", "shown", "skipped", "rejected"] as const;
/** Creator share of a tip, in paise. */
const creatorShare = sql<number>`coalesce(sum(${tips.amountMinor} - ${tips.platformFeeMinor}), 0)::int`;

export class PayoutError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

export interface PayoutSummary {
  bank: { last4: string; ifsc: string; beneficiaryName: string; status: string } | null;
  /** Held at the gateway and ready to withdraw (creator share, after the platform fee). */
  availableMinor: number;
  /** The tips behind `availableMinor`: what viewers paid, and the platform fee taken from it. */
  availableGrossMinor: number;
  availableFeeMinor: number;
  availableTips: number;
  /** Released by a withdrawal, waiting for the gateway's next settlement. */
  processingMinor: number;
  /** Withdrawals that reached the bank, plus tips that settled automatically before withdrawals existed. */
  paidOutMinor: number;
  withdrawals: Pick<Withdrawal, "id" | "amountMinor" | "tipCount" | "status" | "bankLast4" | "failureReason" | "createdAt" | "paidAt">[];
}

/**
 * Creator payouts on top of Razorpay Route. Tip money is never held by OwnStream: each tip's creator
 * share is a gateway transfer to the creator's linked account, parked "on hold" at the gateway.
 * Withdrawing releases those transfers; the gateway then settles them to the creator's bank.
 */
export class PayoutService {
  constructor(
    private db: Db,
    private provider: PaymentProvider,
  ) {}

  async summary(creatorId: string): Promise<PayoutSummary> {
    const paid = and(eq(tips.creatorId, creatorId), inArray(tips.status, [...PAID_STATUSES]));
    const [[account], [avail], [auto], ws] = await Promise.all([
      this.db.select().from(payoutAccounts).where(eq(payoutAccounts.creatorId, creatorId)),
      this.db
        .select({
          amount: creatorShare,
          count: sql<number>`count(*)::int`,
          gross: sql<number>`coalesce(sum(${tips.amountMinor}), 0)::int`,
          fee: sql<number>`coalesce(sum(${tips.platformFeeMinor}), 0)::int`,
        })
        .from(tips)
        .where(and(paid, eq(tips.settlement, "held"), isNull(tips.withdrawalId))),
      this.db.select({ amount: creatorShare }).from(tips).where(and(paid, eq(tips.settlement, "auto"))),
      this.db
        .select()
        .from(withdrawals)
        .where(eq(withdrawals.creatorId, creatorId))
        .orderBy(desc(withdrawals.createdAt))
        .limit(50),
    ]);
    const sumBy = (s: Withdrawal["status"]) => ws.filter((w) => w.status === s).reduce((n, w) => n + w.amountMinor, 0);
    return {
      bank:
        account?.bankLast4 && account.bankIfsc
          ? { last4: account.bankLast4, ifsc: account.bankIfsc, beneficiaryName: account.beneficiaryName ?? "", status: account.bankStatus ?? "pending" }
          : null,
      availableMinor: avail?.amount ?? 0,
      availableGrossMinor: avail?.gross ?? 0,
      availableFeeMinor: avail?.fee ?? 0,
      availableTips: avail?.count ?? 0,
      processingMinor: sumBy("processing"),
      paidOutMinor: sumBy("paid") + (auto?.amount ?? 0),
      withdrawals: ws.map(({ id, amountMinor, tipCount, status, bankLast4, failureReason, createdAt, paidAt }) => ({
        id,
        amountMinor,
        tipCount,
        status,
        bankLast4,
        failureReason,
        createdAt,
        paidAt,
      })),
    };
  }

  /** Adds (or changes) the creator's settlement bank. Creates their gateway linked account the first time. */
  async setBank(creatorId: string, input: BankDetails & { pan: string }): Promise<void> {
    const [creator] = await this.db.select().from(creators).where(eq(creators.id, creatorId));
    if (!creator?.handle) throw new PayoutError(400, "Pick a handle first");
    const [account] = await this.db.select().from(payoutAccounts).where(eq(payoutAccounts.creatorId, creatorId));

    const bank = { beneficiaryName: input.beneficiaryName, accountNumber: input.accountNumber, ifsc: input.ifsc };
    const hasLinkedAccount = account?.providerAccountId && account.provider === this.provider.name;

    let fields: Partial<typeof payoutAccounts.$inferInsert>;
    try {
      if (hasLinkedAccount) {
        const status = await this.provider.updateSettlementBank(account.providerAccountId!, account.productConfigId, bank);
        fields = { bankStatus: status };
      } else {
        const linked = await this.provider.createLinkedAccount({ ...bank, pan: input.pan, referenceId: creatorId, email: creator.email });
        fields = { providerAccountId: linked.accountId, productConfigId: linked.productConfigId, bankStatus: linked.bankStatus };
      }
    } catch (err) {
      throw new PayoutError(502, `Couldn't save your bank with the payment provider. Check the details and try again. (${(err as Error).message.slice(0, 160)})`);
    }

    const values = {
      ...fields,
      provider: this.provider.name,
      status: "active" as const,
      bankLast4: input.accountNumber.slice(-4),
      bankIfsc: input.ifsc,
      beneficiaryName: input.beneficiaryName,
    };
    await this.db
      .insert(payoutAccounts)
      .values({ creatorId, ...values })
      .onConflictDoUpdate({ target: payoutAccounts.creatorId, set: values });
  }

  /**
   * Withdraws everything available: claims the held tips under a new withdrawal (in one transaction, so a
   * double click can't claim them twice), then releases each gateway transfer. Tips whose release fails go
   * back to "available"; the withdrawal keeps only what was actually released.
   */
  async withdraw(creatorId: string): Promise<Withdrawal> {
    const claimed = await this.db.transaction(async (tx) => {
      const [account] = await tx.select().from(payoutAccounts).where(eq(payoutAccounts.creatorId, creatorId)).for("update");
      if (!account?.bankLast4) throw new PayoutError(409, "Add your bank account first");
      if (account.bankStatus === "failed") throw new PayoutError(409, "Your bank account couldn't be verified. Update it and try again.");

      const held = await tx
        .select({ id: tips.id, amountMinor: tips.amountMinor, feeMinor: tips.platformFeeMinor })
        .from(tips)
        .where(
          and(
            eq(tips.creatorId, creatorId),
            inArray(tips.status, [...PAID_STATUSES]),
            eq(tips.settlement, "held"),
            isNull(tips.withdrawalId),
          ),
        )
        .for("update");
      if (held.length === 0) throw new PayoutError(409, "Nothing to withdraw yet");

      const amountMinor = held.reduce((n, t) => n + t.amountMinor - t.feeMinor, 0);
      const [w] = await tx
        .insert(withdrawals)
        .values({ creatorId, amountMinor, tipCount: held.length, status: "processing", bankLast4: account.bankLast4 })
        .returning();
      await tx.update(tips).set({ withdrawalId: w!.id }).where(inArray(tips.id, held.map((t) => t.id)));
      return w!;
    });

    await this.releaseFor(claimed.id);
    await this.refresh(claimed.id);
    const [w] = await this.db.select().from(withdrawals).where(eq(withdrawals.id, claimed.id));
    return w!;
  }

  /** Releases every still-held transfer in a withdrawal. Failures are returned to "available". */
  private async releaseFor(withdrawalId: string): Promise<void> {
    const pending = await this.db
      .select({ id: tips.id, transferId: tips.gatewayTransferId, paymentId: tips.gatewayPaymentId })
      .from(tips)
      .where(and(eq(tips.withdrawalId, withdrawalId), eq(tips.settlement, "held")));

    const failed: string[] = [];
    for (const t of pending) {
      try {
        const transferId = t.transferId ?? (t.paymentId ? await this.provider.fetchPaymentTransferId(t.paymentId) : null);
        if (!transferId) throw new Error("no transfer");
        await this.provider.releaseTransfer(transferId);
        await this.db.update(tips).set({ settlement: "released", gatewayTransferId: transferId }).where(eq(tips.id, t.id));
      } catch {
        failed.push(t.id);
      }
    }
    if (failed.length === 0) return;

    // Hand the failed tips back so they show as available and can be withdrawn again later.
    await this.db.transaction(async (tx) => {
      await tx.update(tips).set({ withdrawalId: null }).where(inArray(tips.id, failed));
      const [left] = await tx
        .select({ amount: creatorShare, count: sql<number>`count(*)::int` })
        .from(tips)
        .where(eq(tips.withdrawalId, withdrawalId));
      const count = left?.count ?? 0;
      await tx
        .update(withdrawals)
        .set(
          count === 0
            ? { status: "failed", amountMinor: 0, tipCount: 0, failureReason: "The payment provider didn't release the funds. Try again in a few minutes." }
            : { amountMinor: left!.amount, tipCount: count },
        )
        .where(eq(withdrawals.id, withdrawalId));
    });
  }

  /**
   * Marks a processing withdrawal paid once every transfer in it has settled to the bank. Re-releases any
   * transfer the gateway still reports on hold (e.g. a crash between claiming and releasing).
   */
  async refresh(withdrawalId: string): Promise<void> {
    const [w] = await this.db.select().from(withdrawals).where(eq(withdrawals.id, withdrawalId));
    if (!w || w.status !== "processing") return;
    await this.releaseFor(withdrawalId);

    const items = await this.db
      .select({ transferId: tips.gatewayTransferId })
      .from(tips)
      .where(and(eq(tips.withdrawalId, withdrawalId), eq(tips.settlement, "released")));
    if (items.length === 0) return;

    let settled = 0;
    for (const { transferId } of items) {
      if (!transferId) continue;
      const s = await this.provider.fetchTransferSettlement(transferId).catch(() => "pending" as const);
      if (s === "on_hold") await this.provider.releaseTransfer(transferId).catch(() => {});
      if (s === "settled") settled++;
    }
    if (settled === items.length) {
      await this.db
        .update(withdrawals)
        .set({ status: "paid", paidAt: new Date() })
        .where(and(eq(withdrawals.id, withdrawalId), eq(withdrawals.status, "processing")));
    }
  }

  /** Background job: advance every processing withdrawal. */
  async refreshAll(): Promise<{ checked: number }> {
    const open = await this.db.select({ id: withdrawals.id }).from(withdrawals).where(eq(withdrawals.status, "processing")).limit(200);
    for (const w of open) await this.refresh(w.id);
    return { checked: open.length };
  }
}
