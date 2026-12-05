/**
 * Tip state machine (plan.md §3.4).
 *
 *  PENDING_PAYMENT ─► PAID ─► QUEUED ─► SHOWN
 *        │              │       ▲  │
 *        ▼              ▼       │  └─► SKIPPED
 *   EXPIRED/FAILED     HELD ────┘ (approve)
 *                       │
 *                       ▼
 *                    REJECTED   (money still goes to the creator; message not shown)
 *
 *  Any of PAID+ ─► REFUNDED / DISPUTED
 *
 * "CREATED" from the plan is folded into PENDING_PAYMENT because the tip row and the
 * gateway order are created in the same request.
 */
export const TIP_STATUSES = [
  "pending_payment",
  "paid",
  "held",
  "queued",
  "shown",
  "skipped",
  "rejected",
  "expired",
  "failed",
  "refunded",
  "disputed",
] as const;
export type TipStatus = (typeof TIP_STATUSES)[number];

const PAID_OR_LATER: TipStatus[] = ["paid", "held", "queued", "shown", "skipped", "rejected"];

export const TIP_TRANSITIONS: Record<TipStatus, readonly TipStatus[]> = {
  pending_payment: ["paid", "expired", "failed"],
  // expired → paid: a late webhook for a payment the viewer actually completed must still count.
  expired: ["paid"],
  failed: ["paid"],
  // paid → skipped: tip is below the creator's "minimum amount to show an alert"
  paid: ["held", "queued", "skipped", "refunded", "disputed"],
  held: ["queued", "rejected", "refunded", "disputed"],
  queued: ["shown", "skipped", "refunded", "disputed"],
  // shown/skipped → queued = "replay"
  shown: ["queued", "refunded", "disputed"],
  skipped: ["queued", "refunded", "disputed"],
  rejected: ["queued", "refunded", "disputed"],
  refunded: [],
  disputed: ["refunded"],
};

export function canTransition(from: TipStatus, to: TipStatus): boolean {
  return TIP_TRANSITIONS[from].includes(to);
}

export function isPaid(status: TipStatus): boolean {
  return PAID_OR_LATER.includes(status);
}
