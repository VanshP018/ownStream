"use client";

import { useEffect, useRef } from "react";
import { PAY_APPS, PayLogo } from "./pay-logos";

// Geometry in a wide 1000 × 210 box: the logos ride the top of a very large circle, so the visible
// part is a broad, shallow arc that spans almost the full width.
const BOX_W = 1000;
const BOX_H = 210;
const CX = 500;
const R = 760;
const CY = R + 36; // top of the arc sits 36 units below the box's top edge
const EDGE = Math.acos((CY - BOX_H) / R); // angle where the circle leaves the box (~40°)
const SLOTS = PAY_APPS.length * 3; // each app repeats around the wheel (~9 on screen at once)
const STEP = (2 * Math.PI) / SLOTS;
const SPEED = (2 * Math.PI) / 260; // slow: one full turn every 260s (logos glide ~1 slot per 6s)

/** Position, size and opacity for a slot at angle `a` (0 = top of the wheel). */
function place(a: number) {
  const wrapped = Math.atan2(Math.sin(a), Math.cos(a)); // -π..π
  const near = Math.max(0, 1 - Math.abs(wrapped) / EDGE); // 1 at the top, 0 at the arc's ends
  // Rounded so the server-rendered starting positions match the browser's exactly (no hydration mismatch).
  const r = (n: number) => Math.round(n * 1000) / 1000;
  return {
    left: r(((CX + R * Math.sin(wrapped)) / BOX_W) * 100),
    top: r(((CY - R * Math.cos(wrapped)) / BOX_H) * 100),
    size: r(34 + 66 * near), // px at desktop size: 100 at the top, 34 at the ends
    opacity: r(Math.min(1, 0.15 + near * 1.5)),
    visible: Math.abs(wrapped) < EDGE,
  };
}

/**
 * Hero arc of UPI app logos that turns slowly like a wheel: logos travel along the curve, growing toward
 * the top and fading out at the ends. Still for visitors who prefer reduced motion.
 */
export function PayWheel() {
  const items = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const offset = ((now - start) / 1000) * SPEED;
      items.current.forEach((el, i) => {
        if (!el) return;
        const p = place(i * STEP - offset);
        el.style.left = `${p.left}%`;
        el.style.top = `${p.top}%`;
        el.style.opacity = String(p.visible ? p.opacity : 0);
        el.style.setProperty("--s", String(p.size));
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="relative mx-auto mt-16 w-full max-w-6xl" style={{ aspectRatio: `${BOX_W} / ${BOX_H}` }}>
      <svg viewBox={`0 0 ${BOX_W} ${BOX_H}`} className="absolute inset-0 h-full w-full" aria-hidden>
        <circle cx={CX} cy={CY} r={R} fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.5" />
      </svg>
      {Array.from({ length: SLOTS }, (_, i) => {
        const app = PAY_APPS[i % PAY_APPS.length]!;
        const p = place(i * STEP);
        return (
          <div
            key={i}
            ref={(el) => {
              items.current[i] = el;
            }}
            aria-hidden={i >= PAY_APPS.length}
            className="absolute -translate-x-1/2 -translate-y-1/2 will-change-[left,top]"
            style={{ left: `${p.left}%`, top: `${p.top}%`, opacity: p.visible ? p.opacity : 0, ["--s" as string]: p.size }}
          >
            {/* Size shrinks with the viewport on phones (0.11vw per px) so neighbours never collide. */}
            <div
              title={app.name}
              className="grid place-items-center rounded-full bg-white shadow-[0_8px_30px_-8px_rgb(0_0_0/0.6)] ring-1 ring-white/10"
              style={{ width: "min(calc(var(--s) * 1px), calc(var(--s) * 0.085vw))", height: "min(calc(var(--s) * 1px), calc(var(--s) * 0.085vw))" }}
            >
              <PayLogo app={app} />
            </div>
          </div>
        );
      })}
      <p className="absolute inset-x-0 -bottom-6 text-center text-sm text-faint">Viewers pay with any UPI app</p>
    </div>
  );
}
