"use client";

import { useCallback, useEffect, useState } from "react";
import { bankDetailsSchema, formatMoney } from "@ownstream/shared";
import { api } from "@/lib/api";
import { feePercent } from "@/lib/fees";
import { useMe } from "@/lib/me";
import { DashboardLoading, DashboardShell, PageBody, PageHeader } from "@/components/dashboard-shell";
import { Button, Card, ErrorText, Field, Input } from "@/components/ui";

type Withdrawal = {
  id: string;
  amountMinor: number;
  tipCount: number;
  status: "processing" | "paid" | "failed";
  bankLast4: string | null;
  failureReason: string | null;
  createdAt: string;
  paidAt: string | null;
};
type Summary = {
  bank: { last4: string; ifsc: string; beneficiaryName: string; status: string } | null;
  availableMinor: number;
  availableGrossMinor: number;
  availableFeeMinor: number;
  availableTips: number;
  processingMinor: number;
  paidOutMinor: number;
  withdrawals: Withdrawal[];
};

const WITHDRAWAL_STATUS: Record<Withdrawal["status"], { label: string; cls: string }> = {
  processing: { label: "On its way", cls: "text-sky-300" },
  paid: { label: "Paid", cls: "text-ok" },
  failed: { label: "Failed", cls: "text-red-300" },
};

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export default function Payouts() {
  const { me, reload } = useMe();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [editingBank, setEditingBank] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(() => api<Summary>("GET", "/api/me/payouts").then(setSummary), []);
  useEffect(() => {
    if (me) void load().catch(() => {});
  }, [me, load]);

  if (!me || !me.urls) return <DashboardLoading />;

  const bank = summary?.bank ?? null;
  const showForm = !bank || editingBank;

  const withdraw = async () => {
    if (!summary || !bank) return;
    if (!confirm(`Withdraw ${formatMoney(summary.availableMinor)} to the account ending ${bank.last4}?`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await api<{ withdrawal: Withdrawal; summary: Summary }>("POST", "/api/me/payouts/withdraw");
      setSummary(res.summary);
      setNotice(
        res.withdrawal.status === "paid"
          ? `${formatMoney(res.withdrawal.amountMinor)} has been paid to your bank.`
          : `${formatMoney(res.withdrawal.amountMinor)} is on its way. It usually reaches your bank within 2 working days.`,
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell me={me}>
      <PageBody>
        <PageHeader
          title="Payouts"
          description="Your tips are held safely by Razorpay, an RBI-licensed payment company, until you withdraw them to your bank."
        />

        {/* Balance */}
        <div className="mb-8 rounded-2xl border border-line bg-panel/70">
          <div className="flex flex-wrap items-end justify-between gap-5 p-5 sm:p-6">
            <div>
              <p className="text-sm text-muted">Available to withdraw</p>
              <p className="mt-1 text-4xl font-medium tracking-tight text-ink tabular-nums">
                {summary ? formatMoney(summary.availableMinor) : "—"}
              </p>
              {summary && summary.availableTips > 0 ? (
                <p className="mt-1.5 text-xs text-muted tabular-nums">
                  {formatMoney(summary.availableGrossMinor)} received from {summary.availableTips} tip{summary.availableTips === 1 ? "" : "s"}
                  <span className="text-faint"> − </span>
                  {formatMoney(summary.availableFeeMinor)} flat {feePercent(me.platformFeeBps)} fee (gateway + platform, all-inclusive)
                </p>
              ) : (
                <p className="mt-1.5 text-xs text-faint">New tips appear here after one flat {feePercent(me.platformFeeBps)} fee, gateway and platform charges included. Nothing else is deducted.</p>
              )}
            </div>
            <div className="flex flex-col items-start gap-2 sm:items-end">
              <Button variant="ember" disabled={busy || !bank || !summary?.availableMinor} onClick={withdraw}>
                {busy ? "Withdrawing…" : bank ? `Withdraw to ••${bank.last4}` : "Withdraw"}
              </Button>
              {!bank && <p className="text-xs text-muted">Add your bank account below first.</p>}
            </div>
          </div>
          <div className="grid grid-cols-2 divide-x divide-line border-t border-line">
            <div className="px-5 py-4 sm:px-6">
              <p className="text-xs text-muted">On its way</p>
              <p className="mt-0.5 text-lg text-ink tabular-nums">{summary ? formatMoney(summary.processingMinor) : "—"}</p>
            </div>
            <div className="px-5 py-4 sm:px-6">
              <p className="text-xs text-muted">Paid out, all time</p>
              <p className="mt-0.5 text-lg text-ink tabular-nums">{summary ? formatMoney(summary.paidOutMinor) : "—"}</p>
            </div>
          </div>
        </div>

        {(notice || error) && (
          <div className="mb-8">
            {notice && <p className="rounded-2xl border border-ok/25 bg-ok/10 px-4 py-3 text-sm text-ok">{notice}</p>}
            <ErrorText>{error}</ErrorText>
          </div>
        )}

        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-6">
            {/* Bank */}
            {showForm ? (
              <BankForm
                changing={!!bank}
                onCancel={bank ? () => setEditingBank(false) : undefined}
                onSaved={(s) => {
                  setSummary(s);
                  setEditingBank(false);
                  void reload();
                }}
              />
            ) : (
              <Card
                title="Bank account"
                action={
                  <button className="text-sm text-muted transition hover:text-ink" onClick={() => setEditingBank(true)}>
                    Change
                  </button>
                }
              >
                <div className="flex items-center gap-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-white/[0.04] text-sm text-ink">₹</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-ink">
                      {bank!.beneficiaryName} · ••••{bank!.last4}
                    </p>
                    <p className="text-xs text-muted">IFSC {bank!.ifsc}</p>
                  </div>
                  <BankBadge status={bank!.status} />
                </div>
              </Card>
            )}

            {/* History */}
            <Card title="Withdrawal history">
              {!summary || summary.withdrawals.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">No withdrawals yet.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {summary.withdrawals.map((w) => {
                    const st = WITHDRAWAL_STATUS[w.status];
                    return (
                      <li key={w.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm text-ink">{date(w.createdAt)}</p>
                          <p className="truncate text-xs text-faint">
                            {w.status === "failed" && w.failureReason
                              ? w.failureReason
                              : `${w.tipCount} tip${w.tipCount === 1 ? "" : "s"}${w.bankLast4 ? ` · to ••${w.bankLast4}` : ""}`}
                          </p>
                        </div>
                        <span className="text-sm text-ink tabular-nums">{formatMoney(w.amountMinor)}</span>
                        <span className={`w-20 text-right text-xs ${st.cls}`}>{st.label}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>

          <Card title="How payouts work">
            <ol className="space-y-4 text-sm text-muted">
              {[
                ["Tips are held safely", `${feePercent(me.platformFeeBps)} of each tip covers all gateway and platform charges, with no extra fees on top. The rest goes to your own account at Razorpay; ownStream never holds your money.`],
                ["Withdraw any time", "One tap sends everything available to your bank. There's no minimum."],
                ["Arrives in about 2 days", "Razorpay pays it out on its next settlement, usually within 2 working days."],
              ].map(([t, d], k) => (
                <li key={t} className="flex gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/[0.07] text-xs text-ink">{k + 1}</span>
                  <span>
                    <span className="block text-ink">{t}</span>
                    {d}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </PageBody>
    </DashboardShell>
  );
}

function BankBadge({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    verified: ["Verified", "border-ok/25 bg-ok/10 text-ok"],
    pending: ["Verifying", "border-sky-400/25 bg-sky-400/10 text-sky-300"],
    failed: ["Couldn't verify", "border-red-400/25 bg-red-500/10 text-red-300"],
  };
  const [label, cls] = map[status] ?? map.pending!;
  return <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs ${cls}`}>{label}</span>;
}

function BankForm({ changing, onCancel, onSaved }: { changing: boolean; onCancel?: () => void; onSaved: (s: Summary) => void }) {
  const [v, setV] = useState({ beneficiaryName: "", accountNumber: "", confirm: "", ifsc: "", pan: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (v.accountNumber.trim() !== v.confirm.trim()) return setError("Account numbers don't match");
    const parsed = bankDetailsSchema.safeParse(v);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your details");
    setBusy(true);
    try {
      onSaved(await api<Summary>("PUT", "/api/me/payouts/bank", parsed.data));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      title={changing ? "Change bank account" : "Add your bank account"}
      subtitle="Must be a savings or current account in your own name."
      className={changing ? "" : "border-brand/30"}
    >
      <form className="space-y-4" onSubmit={submit} autoComplete="off">
        <Field label="Account holder name" hint="Exactly as it appears in your bank records">
          <Input value={v.beneficiaryName} onChange={set("beneficiaryName")} maxLength={120} placeholder="Kavya Sharma" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Account number">
            <Input value={v.accountNumber} onChange={set("accountNumber")} inputMode="numeric" maxLength={18} placeholder="50100123456789" />
          </Field>
          <Field label="Confirm account number">
            <Input value={v.confirm} onChange={set("confirm")} inputMode="numeric" maxLength={18} onPaste={(e) => e.preventDefault()} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="IFSC" hint="On your cheque book or bank app">
            <Input value={v.ifsc} onChange={set("ifsc")} maxLength={11} placeholder="HDFC0001234" className="uppercase" />
          </Field>
          <Field label="PAN" hint="Needed by Razorpay for KYC">
            <Input value={v.pan} onChange={set("pan")} maxLength={10} placeholder="ABCPE1234F" className="uppercase" />
          </Field>
        </div>
        <p className="text-xs text-muted">
          Your details go straight to Razorpay to set up your payout account. ownStream keeps only the last 4 digits of your account
          number. Razorpay then verifies the account automatically, which takes 10–15 minutes.
        </p>
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <Button disabled={busy}>{busy ? "Saving…" : changing ? "Save new account" : "Add bank account"}</Button>
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
