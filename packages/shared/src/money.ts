/** All money is integer minor units (paise / cents). Never floats. */

export const SUPPORTED_CURRENCIES = ["INR"] as const;
export type Currency = (typeof SUPPORTED_CURRENCIES)[number];

const SYMBOLS: Record<Currency, string> = { INR: "₹" };

export function formatMoney(amountMinor: number, currency: Currency = "INR"): string {
  const major = amountMinor / 100;
  const formatted = Number.isInteger(major)
    ? major.toLocaleString("en-IN")
    : major.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${SYMBOLS[currency]}${formatted}`;
}

/** Converts a major-unit input (e.g. "100" or 100.5) to minor units, or null if invalid. */
export function toMinor(major: number | string): number | null {
  const n = typeof major === "string" ? Number(major.trim()) : major;
  if (!Number.isFinite(n) || n <= 0) return null;
  const minor = Math.round(n * 100);
  // Reject sub-paisa precision like 10.005
  if (Math.abs(minor - n * 100) > 1e-6) return null;
  return minor;
}

/**
 * Splits a tip into platform fee and creator share.
 * feeBps = basis points (300 = 3%). Fee rounds down so the creator never loses a paisa to rounding.
 */
export function splitAmount(amountMinor: number, feeBps: number): { feeMinor: number; creatorMinor: number } {
  if (!Number.isInteger(amountMinor) || amountMinor < 0) throw new Error("amountMinor must be a non-negative integer");
  if (!Number.isInteger(feeBps) || feeBps < 0 || feeBps > 10_000) throw new Error("feeBps must be 0..10000");
  const feeMinor = Math.floor((amountMinor * feeBps) / 10_000);
  return { feeMinor, creatorMinor: amountMinor - feeMinor };
}
