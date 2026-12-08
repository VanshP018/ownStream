"use client";

import { formatMoney } from "@ownstream/shared";
import { useEffect, useRef, useState } from "react";
import { MediaArt } from "./media";
import { PAY_APPS, PayLogo } from "./pay-logos";

type Event = { id: number; name: string; amountMinor: number; message: string; sticker: string; app: string };

/** Sample tips cycled by the demo, each with an built-in sticker or GIF (components/media.tsx). */
const SAMPLES: Omit<Event, "id">[] = [
  { name: "Rohit Kumar", amountMinor: 8800, message: "First tip of the day!", sticker: "kiss", app: "PhonePe" },
  { name: "Karan Mehta", amountMinor: 42500, message: "That clutch was insane 😱", sticker: "sheesh", app: "Google Pay" },
  { name: "Priya Patel", amountMinor: 40200, message: "Bro I can't stop laughing", sticker: "dead", app: "Paytm" },
  { name: "Vikram Singh", amountMinor: 57200, message: "Such skill, very aim", sticker: "shiba", app: "WhatsApp Pay" },
  { name: "Divya Nair", amountMinor: 52100, message: "GG! Keep it up", sticker: "gif-clap", app: "BHIM" },
  { name: "Aman Verma", amountMinor: 200000, message: "Big W stream today 🏆", sticker: "gif-hype", app: "Amazon Pay" },
];

const appByName = (name: string) => PAY_APPS.find((a) => a.name === name) ?? PAY_APPS[0]!;
const INITIAL: Event[] = [0, 5, 4, 3, 2].map((s, i) => ({ ...SAMPLES[s]!, id: -i - 1 }));

/**
 * "Watch it work": a mock live stream on the left showing each tip's alert (sticker, name, amount, message),
 * and a Recent events feed on the right that each new tip slides into.
 */
export function LiveDemo() {
  const [events, setEvents] = useState<Event[]>(INITIAL);
  const counter = useRef(0);
  const current = events[0]!;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      const next = ++counter.current;
      setEvents((list) => [{ ...SAMPLES[next % SAMPLES.length]!, id: next }, ...list].slice(0, 5));
    }, 3600);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
      {/* Stream stage */}
      <div className="relative flex min-h-[340px] flex-col items-center justify-center overflow-hidden rounded-[1.75rem] border border-line bg-[#0b0b0e] px-6 py-12 text-center">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(50% 60% at 50% 40%, rgb(255 122 61 / 0.10), transparent 70%)" }}
        />
        <span className="absolute top-5 left-5 flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-bold tracking-wide text-white">
          <span className="live-dot h-1.5 w-1.5 rounded-full bg-white" /> LIVE
        </span>
        <svg viewBox="0 0 24 24" className="absolute top-5 right-5 h-5 w-5 text-white/40" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M11 5 6 9H3v6h3l5 4z" />
          <path d="m16 9 5 6M21 9l-5 6" strokeLinecap="round" />
        </svg>

        <div key={current.id} className="alert-in relative" aria-live="polite">
          <div className="mx-auto w-fit rounded-[1.6rem] shadow-[0_20px_50px_-20px_rgb(0_0_0/0.8)]">
            <MediaArt id={current.sticker} className="h-32 w-32 sm:h-36 sm:w-36" />
          </div>
          <p className="mt-6 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {current.name} <span className="text-brand">tipped {formatMoney(current.amountMinor)}</span>
          </p>
          <p className="mt-2 text-base text-white/60 sm:text-lg">&ldquo;{current.message}&rdquo;</p>
        </div>
      </div>

      {/* Recent events feed */}
      <div className="glass rounded-[1.75rem] p-5 sm:p-6">
        <p className="mb-4 text-base font-semibold text-ink">Recent events</p>
        <ul className="space-y-1.5">
          {events.map((e, i) => {
            const app = appByName(e.app);
            return (
              <li
                key={e.id}
                className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ${i === 0 ? "event-in bg-white/[0.05]" : ""}`}
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white">
                  <PayLogo app={app} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{e.name}</span>
                  <span className="block truncate text-xs text-muted">
                    Tipped {formatMoney(e.amountMinor)} with {e.app}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-brand/15 px-2.5 py-1 text-xs font-semibold text-brand">Tip</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
