"use client";

import { useEffect, useState } from "react";
import { formatMoney } from "@ownstream/shared";
import { tier } from "@/lib/tiers";
import { LogoMark } from "./logo";
import { StyledQr } from "./styled-qr";

const SAMPLE = [
  { name: "Rahul", amountMinor: 50000, message: "Bhai kya clutch tha 🔥 love from Delhi" },
  { name: "Priya", amountMinor: 10000, message: "First time catching you live, subscribed!" },
  { name: "Aman", amountMinor: 200000, message: "GG! Next stream kab hai?" },
  { name: "Sneha", amountMinor: 20000, message: "Play the horror map next 👀" },
];

/** A fake live stream with alerts popping in, exactly as the real OBS overlay renders them. */
export function StreamDemo() {
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<"in" | "out">("in");

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const out = setTimeout(() => setPhase("out"), 3600);
    const next = setTimeout(() => {
      setI((n) => (n + 1) % SAMPLE.length);
      setPhase("in");
    }, 4100);
    return () => {
      clearTimeout(out);
      clearTimeout(next);
    };
  }, [i]);

  const tip = SAMPLE[i]!;
  const t = tier(tip.amountMinor);

  return (
    <div className="relative">
      {/* "Video" frame */}
      <div className="theme-dark glass relative aspect-video overflow-hidden rounded-[1.5rem] bg-bg">
        <div
          className="aurora opacity-70"
          style={{
            background:
              "radial-gradient(40% 50% at 25% 35%, rgb(255 122 61 / 0.35), transparent 70%), radial-gradient(45% 55% at 75% 65%, rgb(99 102 241 / 0.35), transparent 70%), radial-gradient(30% 40% at 60% 20%, rgb(46 230 184 / 0.18), transparent 70%)",
          }}
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_55%,rgb(0_0_0/0.65))]" />
        {/* stream chrome */}
        <div className="absolute top-4 left-4 flex items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-white" /> LIVE
          </span>
          <span className="rounded-md bg-black/50 px-2 py-0.5 text-[11px] text-white/80 backdrop-blur">👁 2,431</span>
        </div>
        <div className="absolute bottom-4 left-4 max-w-[55%]">
          <p className="text-xs text-white/60">Now playing</p>
          <p className="text-sm font-medium text-white sm:text-base">Late-night ranked grind 🎮</p>
        </div>

        {/* Alert (same look as the OBS overlay) */}
        <div className="absolute inset-x-0 top-[12%] flex justify-center px-4">
          <div
            key={i}
            className={`${phase === "in" ? "alert-in" : "alert-out"} w-[min(420px,86%)] overflow-hidden rounded-2xl border border-white/10 backdrop-blur-md`}
            style={{ boxShadow: `0 20px 60px -15px ${t.glow}` }}
          >
            <div
              className="flex items-center justify-between gap-3 px-4 py-2.5"
              style={{ background: `linear-gradient(100deg, ${t.from}, ${t.to})` }}
            >
              <span className="truncate text-sm font-bold text-white drop-shadow sm:text-base">{tip.name}</span>
              <span className="text-base font-black text-white drop-shadow sm:text-lg">{formatMoney(tip.amountMinor)}</span>
            </div>
            <p className="bg-black/70 px-4 py-2.5 text-sm font-medium text-white sm:text-base">{tip.message}</p>
          </div>
        </div>

        {/* QR widget in the corner */}
        <div className="absolute right-4 bottom-4 hidden flex-col items-center gap-2 rounded-2xl border border-white/10 bg-black/65 p-2.5 pb-2 backdrop-blur sm:flex">
          <StyledQr value="https://ownstream.in/@ranked" />
          <span className="text-center leading-tight">
            <span className="block text-[10px] font-semibold text-white">Scan to send a message</span>
            <span className="block font-mono text-[9px] text-white/55">ownstream.in/@ranked</span>
          </span>
        </div>
      </div>

      {/* Floating phone: the viewer's side */}
      <div className="float absolute -bottom-10 -left-4 hidden w-44 rounded-[1.6rem] border border-white/10 bg-panel p-2 shadow-2xl shadow-black/60 lg:block xl:-left-10">
        <div className="rounded-[1.2rem] bg-bg p-3">
          <div className="mb-3 flex items-center gap-2">
            <LogoMark className="h-4 w-4" />
            <span className="text-[10px] text-muted">ownstream.in/@ranked</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {["₹50", "₹100", "₹500"].map((a, n) => (
              <span
                key={a}
                className={`rounded-lg border py-1.5 text-center text-[11px] font-semibold ${n === 2 ? "border-brand bg-brand text-white" : "border-line text-muted"}`}
              >
                {a}
              </span>
            ))}
          </div>
          <div className="mt-2 rounded-lg border border-line px-2 py-1.5 text-[10px] text-muted">Bhai kya clutch tha 🔥</div>
          <div className="mt-2 rounded-full bg-gradient-to-b from-brand-2 to-brand py-1.5 text-center text-[11px] font-semibold text-black">
            Pay ₹500 · UPI
          </div>
        </div>
      </div>
    </div>
  );
}
