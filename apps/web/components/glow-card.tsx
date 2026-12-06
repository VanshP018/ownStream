"use client";

import { useRef, type ElementType, type ReactNode } from "react";

/**
 * Card with a living edge: a faint light always circles its border, and on hover a warm light follows
 * the cursor (inside and along the border) while the card lifts and tilts gently toward it.
 * Tilt is scaled down for wide panels so big cards barely lean. Styles: `.card-fx` in globals.css.
 */
export function GlowCard({
  children,
  className = "",
  as: Tag = "div",
  tilt = true,
}: {
  children: ReactNode;
  className?: string;
  as?: ElementType;
  /** false: keep the glow but don't lift or tilt (for cards holding forms and controls). */
  tilt?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);

  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    const max = tilt ? Math.min(5, 1400 / r.width) : 0; // degrees: ~5° on small cards, ~1° on full-width panels
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
    el.style.setProperty("--ry", `${((px - 0.5) * 2 * max).toFixed(2)}deg`);
    el.style.setProperty("--rx", `${((0.5 - py) * 2 * max).toFixed(2)}deg`);
  };
  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  return (
    <Tag ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} className={`card-fx ${tilt ? "" : "card-fx--flat"} ${className}`}>
      <span aria-hidden className="card-fx-light" />
      <span aria-hidden className="card-fx-ring" />
      {children}
    </Tag>
  );
}
