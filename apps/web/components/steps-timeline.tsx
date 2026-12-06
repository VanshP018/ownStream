"use client";

import { useEffect, useRef, useState } from "react";

const SEGMENT_MS = 1700; // light travelling from one step to the next
const REVEAL_MS = 1100; // pause at each checkpoint while that step reveals
const START_MS = 700; // step 1 lights up, then the light sets off
const EASE = "cubic-bezier(0.55, 0, 0.35, 1)";

type Pt = { x: number; y: number };

/**
 * "Live in three steps": when scrolled into view, a light travels from step 1 to the last step, drawing
 * the line behind it. It stops at each checkpoint, the step there lights up and fades in, then it moves
 * on. Later steps stay hidden until the light reaches them. Horizontal from md, vertical on phones.
 */
export function StepsTimeline({ steps }: { steps: readonly (readonly [string, string])[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"static" | "armed" | "play">("static");
  const [lit, setLit] = useState(0); // how many steps have been revealed while playing

  // Measure the dots and position the rail between the first and last.
  const measure = () => {
    const el = root.current;
    if (!el) return null;
    const box = el.getBoundingClientRect();
    const dots: Pt[] = [...el.querySelectorAll<HTMLElement>("[data-dot]")].map((d) => {
      const r = d.getBoundingClientRect();
      return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
    });
    const first = dots[0];
    const last = dots[dots.length - 1];
    if (!first || !last) return null;
    const horizontal = Math.abs(last.x - first.x) > Math.abs(last.y - first.y);
    const len = horizontal ? last.x - first.x : last.y - first.y;
    el.style.setProperty("--rail-x", `${first.x}px`);
    el.style.setProperty("--rail-y", `${first.y}px`);
    el.style.setProperty("--rail-len", `${len}px`);
    el.dataset.axis = horizontal ? "x" : "y";
    const stops = dots.map((d) => (len > 0 ? (horizontal ? d.x - first.x : d.y - first.y) / len : 0));
    return { horizontal, len, stops };
  };

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Hide later steps once JS runs (so nothing is lost without it), then play when scrolled in.
  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setPhase("armed");
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setPhase("play");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -25% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The sequence: light up step 1, then travel → stop → reveal for each following step.
  useEffect(() => {
    if (phase !== "play") return;
    const el = root.current;
    const fill = el?.querySelector<HTMLElement>(".timeline-fill");
    const head = el?.querySelector<HTMLElement>(".timeline-head");
    const m = measure();
    if (!el || !fill || !head || !m) return;
    let cancelled = false;
    const anims: Animation[] = [];
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const scale = (f: number) => (m.horizontal ? `scaleX(${f})` : `scaleY(${f})`);
    const move = (f: number) => (m.horizontal ? `translateX(${f * m.len}px)` : `translateY(${f * m.len}px)`);

    (async () => {
      setLit(1);
      head.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: "forwards" });
      await wait(START_MS);
      for (let k = 1; k < m.stops.length && !cancelled; k++) {
        const from = m.stops[k - 1]!;
        const to = m.stops[k]!;
        const opts = { duration: SEGMENT_MS, easing: EASE, fill: "forwards" as const };
        const a = fill.animate([{ transform: scale(from) }, { transform: scale(to) }], opts);
        const b = head.animate([{ transform: move(from) }, { transform: move(to) }], opts);
        anims.push(a, b);
        await a.finished.catch(() => {});
        if (cancelled) return;
        setLit(k + 1);
        await wait(REVEAL_MS);
      }
      if (!cancelled) head.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, fill: "forwards" });
    })();

    return () => {
      cancelled = true;
      anims.forEach((a) => a.cancel());
    };
  }, [phase]);

  return (
    <div ref={root} className="timeline relative" data-phase={phase}>
      <div aria-hidden className="timeline-rail">
        <span className="timeline-fill" />
        <span className="timeline-head" />
      </div>
      <ol className="relative grid gap-12 md:grid-cols-3 md:gap-10">
        {steps.map(([title, body], k) => (
          <li key={title} data-step data-on={phase === "play" && k < lit ? "" : undefined} className="timeline-step relative pl-9 md:pl-0">
            <span
              data-dot
              aria-hidden
              className="timeline-dot absolute top-0 left-0 z-10 block h-[15px] w-[15px] rounded-full border border-brand/70 bg-bg p-[3px] md:relative"
            >
              <span className="block h-full w-full rounded-full bg-brand" />
            </span>
            <div className="timeline-copy">
              <p className="font-mono text-xs tracking-widest text-faint uppercase md:mt-7">Step {k + 1}</p>
              <h3 className="mt-2 text-2xl font-medium tracking-tight text-ink">{title}</h3>
              <p className="mt-3 max-w-xs leading-relaxed text-muted">{body}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
