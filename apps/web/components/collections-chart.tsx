"use client";

import { formatMoney } from "@ownstream/shared";
import { useEffect, useRef, useState } from "react";

export type Point = { bucket: string; grossMinor: number; count: number };
export type Granularity = "hour" | "day" | "month";

/** "2026-12-06T15:00" (already in the viewer's zone) → a short label for the granularity. */
export function bucketLabel(bucket: string, g: Granularity, long = false): string {
  const [date, time] = bucket.split("T");
  const [y, m, d] = date!.split("-").map(Number);
  const [h] = (time ?? "00:00").split(":").map(Number);
  const dt = new Date(y!, m! - 1, d!, h!);
  if (g === "hour") {
    const hour = dt.toLocaleTimeString(undefined, { hour: "numeric" });
    return long ? `${dt.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${hour}` : hour;
  }
  if (g === "day") return dt.toLocaleDateString(undefined, long ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short" });
  return dt.toLocaleDateString(undefined, { month: long ? "long" : "short", year: "numeric" });
}

/** Clean axis ticks: 0 and three steps of 1/2/2.5/5 × 10^n rupees. */
function ticks(maxMinor: number): number[] {
  const max = Math.max(maxMinor / 100, 1);
  const raw = max / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * pow).find((s) => s >= raw)!;
  return [0, 1, 2, 3].map((i) => i * step * 100);
}
const compact = (minor: number) => {
  const r = minor / 100;
  return r >= 100_000 ? `₹${(r / 100_000).toFixed(r % 100_000 ? 1 : 0)}L` : r >= 1000 ? `₹${(r / 1000).toFixed(r % 1000 ? 1 : 0)}K` : `₹${r}`;
};

/**
 * Single-series column chart of money collected per bucket. One brand hue, thin columns (≤ 24px) with
 * rounded tops on one baseline, hairline gridlines, a hover/focus tooltip per column.
 */
export function CollectionsChart({ data, granularity }: { data: Point[]; granularity: Granularity }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.floor(e!.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = 220;
  const pad = { top: 12, right: 8, bottom: 26, left: 52 };
  const innerW = width - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const t = ticks(Math.max(...data.map((d) => d.grossMinor), 0));
  const top = t[t.length - 1]!;
  const slot = innerW / Math.max(data.length, 1);
  const barW = Math.max(2, Math.min(24, slot - 2));
  const y = (v: number) => pad.top + innerH - (v / top) * innerH;
  // Label roughly every ~70px so x labels never collide.
  const every = Math.max(1, Math.ceil(70 / slot));

  const hovered = hover !== null ? data[hover] : null;
  const tipX = hover !== null ? pad.left + slot * hover + slot / 2 : 0;

  return (
    <div ref={wrap} className="relative">
      <svg width={width} height={H} role="img" aria-label="Money collected over time" className="block">
        {t.map((v) => (
          <g key={v}>
            <line x1={pad.left} x2={width - pad.right} y1={y(v)} y2={y(v)} stroke="rgb(255 255 255 / 0.07)" strokeWidth="1" />
            <text x={pad.left - 10} y={y(v)} dy="0.32em" textAnchor="end" className="fill-[var(--color-faint)] text-[11px] tabular-nums">
              {compact(v)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.left + slot * i + (slot - barW) / 2;
          const h = d.grossMinor > 0 ? Math.max(2, (d.grossMinor / top) * innerH) : 0;
          const r = Math.min(4, barW / 2, h);
          const y0 = pad.top + innerH;
          return (
            <g key={d.bucket}>
              {/* hit area: the whole slot, full height */}
              <rect
                x={pad.left + slot * i}
                y={pad.top}
                width={slot}
                height={innerH}
                fill="transparent"
                tabIndex={0}
                aria-label={`${bucketLabel(d.bucket, granularity, true)}: ${formatMoney(d.grossMinor)} from ${d.count} tips`}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="outline-none"
              />
              {h > 0 && (
                <path
                  pointerEvents="none"
                  d={`M${x},${y0} V${y0 - h + r} Q${x},${y0 - h} ${x + r},${y0 - h} H${x + barW - r} Q${x + barW},${y0 - h} ${x + barW},${y0 - h + r} V${y0} Z`}
                  fill="var(--color-brand)"
                  opacity={hover === null || hover === i ? 1 : 0.45}
                />
              )}
              {i % every === 0 && (
                <text x={pad.left + slot * i + slot / 2} y={H - 6} textAnchor="middle" className="fill-[var(--color-faint)] text-[11px]">
                  {bucketLabel(d.bucket, granularity)}
                </text>
              )}
            </g>
          );
        })}
        <line x1={pad.left} x2={width - pad.right} y1={pad.top + innerH} y2={pad.top + innerH} stroke="rgb(255 255 255 / 0.14)" strokeWidth="1" />
      </svg>

      {hovered && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line-strong bg-panel px-3 py-2 text-xs shadow-xl shadow-black/50"
          style={{ left: Math.min(Math.max(tipX, 70), width - 70) }}
        >
          <p className="text-sm font-medium text-ink tabular-nums">{formatMoney(hovered.grossMinor)}</p>
          <p className="text-muted">
            {bucketLabel(hovered.bucket, granularity, true)} · {hovered.count} tip{hovered.count === 1 ? "" : "s"}
          </p>
        </div>
      )}
    </div>
  );
}
