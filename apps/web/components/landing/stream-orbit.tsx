"use client";

import { motion } from "motion/react";
import { STREAM_APPS, STREAM_PLATFORMS, onColor, type Brand } from "../brand-logos";
import { LogoMark } from "../logo";
import { EASE } from "./motion";

/** Position on a circle, in % of the box, rounded so server and client markup match. */
const at = (i: number, n: number, r: number, offset = 0) => {
  const a = (i / n) * Math.PI * 2 + offset;
  return { left: `${(50 + r * Math.cos(a)).toFixed(2)}%`, top: `${(50 + r * Math.sin(a)).toFixed(2)}%` };
};

function Ring({ items, r, dur, reverse = false, big = false, offset = 0 }: { items: Brand[]; r: number; dur: number; reverse?: boolean; big?: boolean; offset?: number }) {
  const spin = { animationDuration: `${dur}s`, animationDirection: reverse ? "reverse" : "normal" } as const;
  // the counter-spin keeps every logo upright while its ring turns
  const counter = { animationDuration: `${dur}s`, animationDirection: reverse ? "normal" : "reverse" } as const;
  return (
    <div className="orbit-spin absolute inset-0" style={spin}>
      <div className="absolute rounded-full border border-white/[0.07]" style={{ inset: `${50 - r}%` }} />
      {items.map((b, i) => {
        const fill = b.color === "#000000" ? "#f5f5f5" : b.color;
        return (
          <div key={b.name} className="absolute -translate-x-1/2 -translate-y-1/2" style={at(i, items.length, r, offset)}>
            <div className="orbit-spin flex flex-col items-center gap-2" style={counter}>
              <span
                className={`grid place-items-center rounded-full ${big ? "h-14 w-14 sm:h-20 sm:w-20" : "h-10 w-10 sm:h-12 sm:w-12"}`}
                style={{ background: fill, boxShadow: `0 0 0 1px rgb(255 255 255 / 0.12), 0 0 40px -6px ${fill}aa` }}
              >
                <svg viewBox="0 0 24 24" className={big ? "h-7 w-7 sm:h-10 sm:w-10" : "h-5 w-5 sm:h-6 sm:w-6"} aria-hidden>
                  <path d={b.path} fill={onColor(fill)} />
                </svg>
              </span>
              {big && <span className="hidden text-sm font-medium whitespace-nowrap text-ink sm:block">{b.name}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * ownStream at the centre, the streaming software it plugs into circling close, and the platforms you
 * stream to circling further out the other way. No frame: it floats on the page.
 */
export function StreamOrbit() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92, filter: "blur(12px)" }}
      whileInView={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "0px 0px -15% 0px" }}
      transition={{ duration: 1.4, ease: EASE }}
      className="relative mx-auto aspect-square w-full max-w-[640px]"
      role="img"
      aria-label={`Works with ${STREAM_APPS.map((a) => a.name).join(", ")} on ${STREAM_PLATFORMS.map((p) => p.name).join(", ")}`}
    >
      <div aria-hidden className="absolute inset-[18%] rounded-full" style={{ background: "radial-gradient(circle, rgb(255 180 162 / 0.22), rgb(192 206 242 / 0.08) 45%, transparent 70%)" }} />
      {[0, 1, 2].map((k) => (
        <span key={k} aria-hidden className="orbit-ripple absolute inset-[38%] rounded-full border border-[#feeae1]/40" style={{ animationDelay: `${k * 1.3}s` }} />
      ))}
      <Ring items={STREAM_APPS} r={24} dur={26} big offset={-Math.PI / 2} />
      <Ring items={STREAM_PLATFORMS} r={44} dur={60} reverse />
      <div className="absolute top-1/2 left-1/2 grid h-24 w-24 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full sm:h-28 sm:w-28" style={{ background: "#111113", boxShadow: "0 0 0 1px rgb(255 255 255 / 0.12), 0 0 60px -4px rgb(255 180 162 / 0.45), inset 0 1px 0 rgb(255 255 255 / 0.1)" }}>
        <LogoMark className="h-12 w-12 sm:h-14 sm:w-14" />
      </div>
    </motion.div>
  );
}

const POINTS = [
  ["Alerts in under a second", "Tips land on stream the moment they're paid, with stickers and sound."],
  ["Chat stays clean", "Phone numbers, links and abuse are masked before they reach your screen."],
  ["Only real payments", "Every tip is verified with the payment provider. Screenshots don't count."],
  ["Your money, your account", "Fans pay into your own Razorpay account. Nothing to withdraw, no threshold."],
] as const;

/** Four plain lines of copy under the studio, no cards. */
export function StudioPoints() {
  return (
    <dl className="mt-16 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
      {POINTS.map(([t, d], k) => (
        <motion.div
          key={t}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "0px 0px -10% 0px" }}
          transition={{ duration: 0.9, delay: k * 0.08, ease: EASE }}
        >
          <dt className="flex items-center gap-2.5 text-[17px] font-medium tracking-[-0.01em] text-ink">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: "linear-gradient(135deg,#feeae1,#c0cef2)", boxShadow: "0 0 10px rgb(255 180 162 / 0.7)" }} />
            {t}
          </dt>
          <dd className="mt-2 text-[15px] leading-relaxed text-muted">{d}</dd>
        </motion.div>
      ))}
    </dl>
  );
}
