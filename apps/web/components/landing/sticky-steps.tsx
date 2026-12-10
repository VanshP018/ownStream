"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { TipPageMock } from "../tip-page-mock";
import { EASE } from "./motion";
import { LiveVisual, ObsVisual } from "./stream-visuals";

const STEPS = [
  {
    title: "Claim your link",
    body: "Pick a handle, connect payouts, and set your quick amounts and filters. Your tip page is live at ownstream.in/@you.",
  },
  {
    title: "Add it to OBS",
    body: "Paste the alert overlay and the QR widget as browser sources. Works the same in Streamlabs, XSplit, vMix and Meld.",
  },
  {
    title: "Go live",
    body: "Viewers scan, pay with any UPI app, and their name, message and sticker appear on stream about a second later.",
  },
];

const VISUALS: ReactNode[] = [<TipPageMock key="tip" />, <ObsVisual key="obs" />, <LiveVisual key="live" />];

function Step({ i, active, lit, dotRef }: { i: number; active: boolean; lit: boolean; dotRef: (el: HTMLSpanElement | null) => void }) {
  const s = STEPS[i]!;
  return (
    <div className="flex flex-col justify-center py-12 lg:min-h-[78vh] lg:py-0">
      <div className="mb-10 lg:hidden">{VISUALS[i]}</div>
      <motion.div animate={{ opacity: active ? 1 : 0.22 }} transition={{ duration: 0.6, ease: EASE }} className="relative max-lg:!opacity-100">
        {/* Checkpoint on the loading line: lights up the moment the glowing head reaches it (measured, not
            guessed), with a pop, a halo, and a ring bursting outwards. */}
        <span ref={dotRef} aria-hidden className="absolute top-0.5 -left-12 z-10 h-[15px] w-[15px]">
          <AnimatePresence>
            {lit && (
              <motion.span
                key="burst"
                className="absolute inset-0 rounded-full border-2 border-[#ffb4a2]"
                initial={{ scale: 1, opacity: 0.9 }}
                animate={{ scale: 3.2, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.9, ease: EASE }}
              />
            )}
          </AnimatePresence>
          <motion.span
            className="absolute inset-0 grid place-items-center rounded-full border-2 bg-bg"
            animate={{
              borderColor: lit ? "#feeae1" : "rgb(255 255 255 / 0.18)",
              scale: lit ? [1, 1.6, 1] : 1,
              boxShadow: lit ? "0 0 0 6px rgb(254 234 225 / 0.12), 0 0 24px 2px rgb(255 180 162 / 0.55)" : "0 0 0 0px rgb(254 234 225 / 0)",
            }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <motion.span className="h-[7px] w-[7px] rounded-full bg-[#feeae1]" animate={{ scale: lit ? 1 : 0 }} transition={{ duration: 0.4, ease: EASE }} />
          </motion.span>
        </span>
        <span className="grad-text font-mono text-sm font-semibold">0{i + 1}</span>
        <h3 className="title-sheen mt-4 text-4xl font-light tracking-[-0.035em] sm:text-5xl">{s.title}</h3>
        <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">{s.body}</p>
      </motion.div>
    </div>
  );
}

/** "How it works": the visual stays pinned while three steps scroll past it, swapping as each one takes focus. */
export function StickySteps() {
  const list = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const dots = useRef<(HTMLSpanElement | null)[]>([]);

  // The rail runs exactly from the first checkpoint to the last one (measured, so it always meets them).
  const [geo, setGeo] = useState({ top: 0, height: 0, at: [0, 0.5, 1] });
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const measure = () => {
      const base = el.getBoundingClientRect().top;
      const ys = dots.current.map((d) => (d ? d.getBoundingClientRect().top - base + 7.5 : 0));
      const top = ys[0] ?? 0;
      const height = Math.max(1, (ys[ys.length - 1] ?? 0) - top);
      setGeo({ top, height, at: ys.map((y) => (y - top) / height) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The glowing head sits on the middle of the screen: 0 when the first checkpoint is there, 1 at the last.
  const { scrollYProgress } = useScroll({ target: rail, offset: ["start center", "end center"] });
  const fill = useSpring(scrollYProgress, { stiffness: 500, damping: 50, mass: 0.2 });
  const headTop = useTransform(fill, (v) => `${v * 100}%`);

  // A checkpoint lights the moment the head reaches it; the pinned visual starts changing a little before,
  // so the new picture is already in place as the step's title arrives.
  const [p, setP] = useState(0);
  useMotionValueEvent(fill, "change", setP);
  const litCount = geo.at.filter((a) => p >= a - 0.004).length;
  const shown = Math.max(0, geo.at.filter((a) => p >= a - 0.12).length - 1);

  return (
    <div className="grid gap-x-20 lg:grid-cols-2">
      <div className="hidden lg:block">
        <div className="sticky top-0 grid h-screen items-center">
          {/* All visuals share one grid cell, so the outgoing and incoming ones crossfade instead of queueing. */}
          <AnimatePresence initial={false}>
            <motion.div
              key={shown}
              className="w-full"
              style={{ gridArea: "1 / 1" }}
              initial={{ opacity: 0, y: 24, scale: 0.97, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -16, scale: 0.98, filter: "blur(8px)" }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              {VISUALS[shown]}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div ref={list} className="relative pl-12 lg:my-[11vh]">
        <div ref={rail} aria-hidden className="absolute left-[6.5px] w-[2px] rounded-full bg-white/[0.08]" style={{ top: geo.top, height: geo.height }}>
          <motion.div className="absolute inset-0 origin-top rounded-full bg-[linear-gradient(180deg,#feeae1,#ffb4a2_50%,#c0cef2)] shadow-[0_0_12px_rgb(254_234_225/0.5)]" style={{ scaleY: fill }} />
          <motion.span
            className="absolute left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_3px_#ffb4a2,0_0_20px_6px_rgb(254_234_225/0.6)]"
            style={{ top: headTop }}
          />
        </div>
        {STEPS.map((_, i) => (
          <Step key={i} i={i} active={shown === i} lit={i < litCount} dotRef={(el) => { dots.current[i] = el; }} />
        ))}
      </div>
    </div>
  );
}
