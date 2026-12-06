"use client";

import { useEffect, useRef, useState } from "react";
import { IconCheck } from "./icons";

export type RangeValue = { key: string; label: string; from: Date; to: Date };

const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monthLabel = (d: Date) => d.toLocaleDateString(undefined, { month: "long", year: "numeric" });

/** Preset ranges, all in the viewer's local time. `to` is exclusive (start of the next day/month). */
export function presetRange(key: string, now = new Date()): RangeValue {
  const today = startOfDay(now);
  const tomorrow = addDays(today, 1);
  switch (key) {
    case "today":
      return { key, label: "Today", from: today, to: tomorrow };
    case "yesterday":
      return { key, label: "Yesterday", from: addDays(today, -1), to: today };
    case "7d":
      return { key, label: "Last 7 days", from: addDays(today, -6), to: tomorrow };
    case "30d":
      return { key, label: "Last 30 days", from: addDays(today, -29), to: tomorrow };
    case "90d":
      return { key, label: "Last 90 days", from: addDays(today, -89), to: tomorrow };
    case "month":
      return { key, label: "This month", from: new Date(today.getFullYear(), today.getMonth(), 1), to: tomorrow };
    case "lastmonth": {
      const from = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      return { key, label: "Last month", from, to: new Date(today.getFullYear(), today.getMonth(), 1) };
    }
    case "year":
      return { key, label: "This year", from: new Date(today.getFullYear(), 0, 1), to: tomorrow };
    case "all":
      return { key, label: "All time", from: new Date(today.getFullYear() - 4, today.getMonth(), 1), to: tomorrow };
    default:
      return presetRange("7d", now);
  }
}

const PRESETS = ["today", "yesterday", "7d", "30d", "90d", "month", "lastmonth", "year", "all"];

/** Whether the range reaches the present, i.e. new tips can still land in it. */
export const isLive = (r: RangeValue) => r.to.getTime() > Date.now() - DAY;

const pad = (n: number) => String(n).padStart(2, "0");
const toLocalInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmtShort = (d: Date) => d.toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/**
 * Date range picker in the common dashboard style: preset rows (with a check on the selected one),
 * then a month picker and a custom from/to (date + time) below a hairline.
 */
export function DateRangePicker({ value, onChange }: { value: RangeValue; onChange: (r: RangeValue) => void }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => `${value.from.getFullYear()}-${pad(value.from.getMonth() + 1)}`);
  const [from, setFrom] = useState(toLocalInput(value.from));
  const [to, setTo] = useState(toLocalInput(new Date(value.to.getTime() - 60_000)));
  const [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const pick = (r: RangeValue) => {
    onChange(r);
    setOpen(false);
    setError("");
  };

  return (
    <div ref={root} className="relative">
      <button
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-lg border border-line bg-panel/70 px-3.5 py-2 text-sm text-ink transition hover:border-line-strong"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-muted" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
          <path d="M3.5 10h17M8 3v4M16 3v4" strokeLinecap="round" />
        </svg>
        {value.label}
        <svg viewBox="0 0 24 24" className={`h-4 w-4 text-muted transition ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div role="dialog" aria-label="Choose a date range" className="absolute top-full left-0 z-30 mt-2 w-[300px] rounded-xl border border-line-strong bg-panel p-1.5 shadow-2xl shadow-black/60">
          <ul>
            {PRESETS.map((k) => {
              const r = presetRange(k);
              const selected = value.key === k;
              return (
                <li key={k}>
                  <button
                    onClick={() => pick(r)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition hover:bg-white/[0.05] ${selected ? "font-medium text-ink" : "text-muted"}`}
                  >
                    {r.label}
                    {selected && <IconCheck className="h-4 w-4 text-ink" />}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-1.5 space-y-3 border-t border-line px-3 pt-3 pb-2">
            <label className="block">
              <span className="mb-1 block text-xs text-muted">A specific month</span>
              <div className="flex gap-2">
                <input
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-line bg-white/[0.03] px-2.5 py-1.5 text-sm text-ink [color-scheme:dark]"
                />
                <button
                  className="rounded-lg border border-line px-3 text-sm text-ink transition hover:bg-white/[0.05]"
                  onClick={() => {
                    const [y, m] = month.split("-").map(Number);
                    if (!y || !m) return;
                    const start = new Date(y, m - 1, 1);
                    pick({ key: `m:${month}`, label: monthLabel(start), from: start, to: new Date(y, m, 1) });
                  }}
                >
                  Apply
                </button>
              </div>
            </label>

            <div>
              <span className="mb-1 block text-xs text-muted">Custom range (date and time)</span>
              <div className="grid gap-2">
                <input
                  type="datetime-local"
                  aria-label="From"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="rounded-lg border border-line bg-white/[0.03] px-2.5 py-1.5 text-sm text-ink [color-scheme:dark]"
                />
                <input
                  type="datetime-local"
                  aria-label="To"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="rounded-lg border border-line bg-white/[0.03] px-2.5 py-1.5 text-sm text-ink [color-scheme:dark]"
                />
                {error && <p className="text-xs text-red-300">{error}</p>}
                <button
                  className="rounded-lg bg-ink py-1.5 text-sm font-medium text-black transition hover:bg-white"
                  onClick={() => {
                    const f = new Date(from);
                    const t = new Date(new Date(to).getTime() + 60_000); // include the chosen end minute
                    if (isNaN(f.getTime()) || isNaN(t.getTime()) || t <= f) return setError("End must be after start");
                    pick({ key: "custom", label: `${fmtShort(f)} – ${fmtShort(new Date(t.getTime() - 60_000))}`, from: f, to: t });
                  }}
                >
                  Apply custom range
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
