"use client";

import "lenis/dist/lenis.css";
import { ReactLenis } from "lenis/react";
import {
  animate,
  motion,
  MotionConfig,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";

/** Apple-style easing: quick start, long soft landing. */
export const EASE = [0.16, 1, 0.3, 1] as const;

/** Smooth (inertial) scrolling for the whole page, plus reduced-motion support for every animation inside. */
export function LandingMotion({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <MotionConfig reducedMotion="user">
      {reduce ? children : <ReactLenis root options={{ lerp: 0.09, anchors: { offset: -72 } }}>{children}</ReactLenis>}
    </MotionConfig>
  );
}

/** Fades and lifts its children in (with a touch of blur) the first time they scroll into view. */
export function FadeUp({
  children,
  delay = 0,
  className = "",
  y = 28,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  y?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, filter: "blur(8px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 1.1, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/** Headline that rises in word by word. Pass words as nodes so single words can carry their own styling. */
export function WordsIn({ words, className = "", wordClassName = "", delay = 0 }: { words: ReactNode[]; className?: string; wordClassName?: string; delay?: number }) {
  return (
    <span className={className}>
      {words.map((w, i) =>
        w === "\n" ? (
          <br key={i} />
        ) : (
          <span key={i} className="inline-block overflow-x-visible overflow-y-clip pb-[0.12em] align-top">
            <motion.span
              className={`inline-block ${wordClassName}`}
              initial={{ y: "105%", opacity: 0, rotate: 4 }}
              animate={{ y: "0%", opacity: 1, rotate: 0 }}
              transition={{ duration: 1.2, delay: delay + i * 0.07, ease: EASE }}
            >
              {w}
              {" "}
            </motion.span>
          </span>
        ),
      )}
    </span>
  );
}

/** A paragraph whose words light up one by one as you scroll through it (Apple's "reading" effect). */
export function ScrollFillText({ text, className = "" }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] });
  const words = text.split(" ");
  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => (
        <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]}>
          {w}
        </Word>
      ))}
    </p>
  );
}

function Word({ children, progress, range }: { children: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.14, 1]);
  const accent = /95%|5%|yours\.?/i.test(children);
  return (
    <motion.span style={{ opacity }} className={`inline-block ${accent ? "grad-text" : ""}`}>
      {children}
      {" "}
    </motion.span>
  );
}

/** Counts up to `to` once it scrolls into view. */
export function CountUp({ to, suffix = "", className = "" }: { to: number; suffix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -20% 0px" });
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || !inView) return;
    if (reduce) {
      el.textContent = `${to}${suffix}`;
      return;
    }
    const c = animate(0, to, { duration: 2.2, ease: EASE, onUpdate: (v) => (el.textContent = `${Math.round(v)}${suffix}`) });
    return () => c.stop();
  }, [inView, reduce, to, suffix]);
  return (
    <span ref={ref} className={className}>
      {to}
      {suffix}
    </span>
  );
}

/** A bar that grows to `value`% when scrolled into view. */
export function GrowBar({ value, className = "", delay = 0 }: { value: number; className?: string; delay?: number }) {
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-white/[0.06]">
      <motion.div
        className={`h-full rounded-full ${className}`}
        initial={{ width: "0%" }}
        whileInView={{ width: `${value}%` }}
        viewport={{ once: true, margin: "0px 0px -15% 0px" }}
        transition={{ duration: 1.8, delay, ease: EASE }}
      />
    </div>
  );
}
