"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { MediaArt } from "../media";
import { StyledQr } from "../styled-qr";
import { EASE } from "./motion";

/* Photo: Yan Krukov on Pexels (Pexels License, free for commercial use). */
const STREAMER = "/demo/streamer.jpg";

const TIPS = [
  { name: "Rahul", amount: "₹500", msg: "GG! Keep it up 🔥", art: "gif-hype" },
  { name: "Priya", amount: "₹402", msg: "I can't stop laughing", art: "dead" },
  { name: "Karan", amount: "₹425", msg: "That clutch was insane", art: "sheesh" },
] as const;

function useCycle(n: number, ms: number) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((v) => (v + 1) % n), ms);
    return () => clearInterval(id);
  }, [n, ms]);
  return i;
}

/** The on-stream alert, as the ownStream browser source draws it. */
function Alert({ tip, small = false }: { tip: (typeof TIPS)[number]; small?: boolean }) {
  return (
    <div className="text-center" style={{ textShadow: "0 2px 10px rgb(0 0 0 / 0.8)" }}>
      <motion.div
        initial={{ scale: 0.4, rotate: -12 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 280, damping: 13, delay: 0.1 }}
      >
        <MediaArt id={tip.art} className={`mx-auto ${small ? "h-10 w-10" : "h-14 w-14"}`} />
      </motion.div>
      <p className={`mt-1.5 font-semibold text-white ${small ? "text-[11px]" : "text-[15px]"}`}>
        {tip.name} <span style={{ color: "#ffb4a2" }}>tipped {tip.amount}</span>
      </p>
      <p className={`text-white/85 ${small ? "text-[9px]" : "text-[11px]"}`}>&ldquo;{tip.msg}&rdquo;</p>
    </div>
  );
}

function QrWidget({ small = false }: { small?: boolean }) {
  return (
    <div className={`rounded-md bg-white text-center text-black shadow-lg ${small ? "p-1" : "p-1.5"}`}>
      <StyledQr value="https://ownstream.in/@arjun" className={small ? "h-9 w-9" : "h-12 w-12"} />
      <p className={`mt-0.5 font-semibold ${small ? "text-[6px]" : "text-[7.5px]"}`}>Scan to tip</p>
    </div>
  );
}

/* ───────────── Step 2: OBS Studio with the ownStream sources added ───────────── */

const Eye = () => (
  <svg viewBox="0 0 16 16" className="h-2.5 w-2.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
    <path d="M1 8s2.5-4.5 7-4.5S15 8 15 8s-2.5 4.5-7 4.5S1 8 1 8Z" />
    <circle cx="8" cy="8" r="2" />
  </svg>
);
const Globe = () => (
  <svg viewBox="0 0 16 16" className="h-2.5 w-2.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
    <circle cx="8" cy="8" r="6.3" />
    <path d="M1.7 8h12.6M8 1.7c2 2 2 10.6 0 12.6M8 1.7c-2 2-2 10.6 0 12.6" />
  </svg>
);

function Dock({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`${wide ? "hidden sm:flex" : "flex"} min-w-0 flex-col overflow-hidden rounded-[3px] bg-[#272930]`}>
      <p className="border-b border-black/40 bg-[#2f323a] px-2 py-1 text-[9px] font-medium text-white/70">{title}</p>
      <div className="flex-1 p-1">{children}</div>
    </div>
  );
}

export function ObsVisual() {
  const sources = [
    { name: "ownStream alerts", icon: <Globe />, fresh: true },
    { name: "ownStream QR", icon: <Globe />, fresh: true },
    { name: "Webcam", icon: <Eye />, fresh: false },
    { name: "Game Capture", icon: <Eye />, fresh: false },
  ];
  return (
    <div
      className="mx-auto w-full max-w-[600px] overflow-hidden rounded-xl border border-[#3a3d46] bg-[#1d1e23] text-white"
      style={{ boxShadow: "0 40px 100px -30px rgb(0 0 0 / 0.9), 0 0 0 1px rgb(0 0 0 / 0.6)" }}
    >
      {/* Title bar */}
      <div className="relative flex items-center gap-1.5 border-b border-black/50 bg-[#25272d] px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        <span className="absolute inset-x-0 text-center text-[10px] text-white/55">OBS 31.0.2 - Profile: Arjun - Scenes: Gaming</span>
      </div>

      {/* Preview canvas */}
      <div className="bg-[#141518] p-2">
        <div className="relative aspect-video overflow-hidden bg-black">
          <Image src={STREAMER} alt="" fill sizes="600px" className="object-cover" priority={false} />
          {/* The alert source, selected: OBS draws a red transform box with handles */}
          <motion.div
            className="absolute top-[8%] left-[5%] w-[36%]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1, duration: 0.4 }}
          >
            <div className="relative border border-[#e5484d] px-2 py-1.5">
              {["-top-[3px] -left-[3px]", "-top-[3px] -right-[3px]", "-bottom-[3px] -left-[3px]", "-right-[3px] -bottom-[3px]", "-top-[3px] left-1/2 -translate-x-1/2", "-bottom-[3px] left-1/2 -translate-x-1/2"].map((p) => (
                <span key={p} className={`absolute h-[5px] w-[5px] bg-[#e5484d] ${p}`} />
              ))}
              <Alert tip={TIPS[0]} small />
            </div>
          </motion.div>
          <motion.div className="absolute right-[3%] bottom-[5%]" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.3, duration: 0.5, ease: EASE }}>
            <QrWidget small />
          </motion.div>
        </div>
      </div>

      {/* Docks */}
      <div className="grid grid-cols-2 gap-1 px-1 pb-1 sm:grid-cols-[0.8fr_1.25fr_1.25fr_0.9fr]">
        <Dock title="Scenes" wide>
          {["Gaming", "Just Chatting", "BRB"].map((s, i) => (
            <p key={s} className={`truncate rounded-[2px] px-1.5 py-[3px] text-[9px] ${i === 0 ? "bg-[#3b5bab] text-white" : "text-white/65"}`}>
              {s}
            </p>
          ))}
        </Dock>
        <Dock title="Sources">
          {sources.map((s, i) => (
            <motion.p
              key={s.name}
              initial={s.fresh ? { opacity: 0, x: -14, backgroundColor: "rgb(59 91 171 / 0)" } : false}
              animate={{ opacity: 1, x: 0, backgroundColor: i === 0 ? "rgb(59 91 171 / 1)" : "rgb(59 91 171 / 0)" }}
              transition={{ delay: 0.3 + i * 0.25, duration: 0.6, ease: EASE }}
              className={`flex items-center gap-1.5 rounded-[2px] px-1.5 py-[3px] text-[9px] ${s.fresh ? "text-white" : "text-white/60"}`}
            >
              {s.icon}
              <span className="truncate">{s.name}</span>
              <span className="ml-auto text-white/50">
                <Eye />
              </span>
            </motion.p>
          ))}
        </Dock>
        <Dock title="Audio Mixer">
          {[
            ["Desktop Audio", "1.3s"],
            ["Mic/Aux", "0.9s"],
            ["ownStream alerts", "0.6s"],
          ].map(([n, d], i) => (
            <div key={n} className="px-1 py-[2px]">
              <div className="flex justify-between text-[8px] text-white/60">
                <span className="truncate">{n}</span>
                <span className="tabular-nums">-{(6 + i * 3).toFixed(1)} dB</span>
              </div>
              <div className="mt-[2px] h-[4px] overflow-hidden rounded-[1px] bg-black/50">
                <span className="obs-meter block h-full" style={{ animationDuration: d, animationDelay: `${i * -0.3}s` }} />
              </div>
            </div>
          ))}
        </Dock>
        <Dock title="Controls" wide>
          <p className="mb-[3px] rounded-[2px] bg-[#3b5bab] px-1.5 py-[3px] text-center text-[8.5px] text-white">Stop Streaming</p>
          {["Start Recording", "Studio Mode", "Settings"].map((b) => (
            <p key={b} className="mb-[3px] truncate rounded-[2px] bg-[#3a3d46] px-1.5 py-[3px] text-center text-[8.5px] text-white/80">
              {b}
            </p>
          ))}
        </Dock>
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-end gap-3 border-t border-black/50 bg-[#25272d] px-3 py-1 font-mono text-[8.5px] text-white/50">
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 bg-[#3ecf8e]" /> LIVE 00:42:17
        </span>
        <span className="hidden sm:inline">REC 00:00:00</span>
        <span className="hidden sm:inline">CPU 3.1%</span>
        <span>60.00 / 60.00 FPS</span>
      </div>
    </div>
  );
}

/* ───────────── Step 3: the stream as viewers see it ───────────── */

const CHAT = [
  { u: "rohit_07", c: "#ffb4a2", m: "bro is cracked 💀" },
  { u: "sneha.gg", c: "#c0cef2", m: "W stream" },
  { u: "arjun_fan", c: "#3ecf8e", m: "that flick 😭" },
  { u: "meera", c: "#feeae1", m: "play horror next pls" },
];

export function LiveVisual() {
  const i = useCycle(TIPS.length, 3200);
  const tip = TIPS[i]!;
  return (
    <div
      className="mx-auto w-full max-w-[600px] overflow-hidden rounded-xl border border-white/10 bg-[#0f0f11] text-white"
      style={{ boxShadow: "0 40px 100px -30px rgb(0 0 0 / 0.9)" }}
    >
      <div className="grid sm:grid-cols-[1fr_150px]">
        <div className="min-w-0">
          {/* Player */}
          <div className="relative aspect-video overflow-hidden bg-black">
            <Image src={STREAMER} alt="A streamer live on camera with a viewer's tip alert on screen" fill sizes="450px" className="object-cover" />
            <div className="absolute top-2 left-2 flex items-center gap-1.5 text-[9px] font-semibold">
              <span className="flex items-center gap-1 rounded-[3px] bg-red-600 px-1.5 py-[2px]">
                <span className="live-dot h-1 w-1 rounded-full bg-white" /> LIVE
              </span>
              <span className="rounded-[3px] bg-black/60 px-1.5 py-[2px] tabular-nums">1,284</span>
            </div>
            <div className="absolute top-[14%] left-[4%] w-[44%]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 14, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.96 }}
                  transition={{ duration: 0.5, ease: EASE }}
                >
                  <Alert tip={tip} />
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="absolute right-[3%] bottom-[16%]">
              <QrWidget />
            </div>
            {/* Player controls */}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2.5 pt-5 pb-1.5">
              <div className="h-[2px] rounded-full bg-red-600" />
              <div className="mt-1.5 flex items-center gap-2.5 text-white/90">
                <svg viewBox="0 0 16 16" className="h-3 w-3" fill="currentColor" aria-hidden>
                  <rect x="3" y="2" width="3.5" height="12" rx="1" />
                  <rect x="9.5" y="2" width="3.5" height="12" rx="1" />
                </svg>
                <svg viewBox="0 0 16 16" className="h-3 w-3" fill="currentColor" aria-hidden>
                  <path d="M2 6h3l4-3.5v11L5 10H2z" />
                  <path d="M11 5.5a3.5 3.5 0 0 1 0 5" stroke="currentColor" strokeWidth="1.4" fill="none" />
                </svg>
                <span className="flex items-center gap-1 text-[9px] font-medium">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-600" /> Live
                </span>
                <span className="ml-auto text-[9px] text-white/70">1080p60</span>
              </div>
            </div>
          </div>
          {/* Channel row */}
          <div className="flex items-center gap-2.5 px-3 py-2.5">
            <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full ring-2 ring-red-600">
              <Image src={STREAMER} alt="" fill sizes="32px" className="object-cover object-[62%_30%] scale-[2.4]" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold">Ranked grind till Conqueror 🔥 | !tip</p>
              <p className="text-[10px] text-white/50">Arjun Plays · 1.2K watching</p>
            </div>
          </div>
        </div>

        {/* Chat */}
        <div className="hidden flex-col border-l border-white/[0.08] bg-[#141416] sm:flex">
          <p className="border-b border-white/[0.08] px-2.5 py-2 text-[10px] font-semibold text-white/80">Live chat</p>
          <div className="flex flex-1 flex-col justify-end gap-1.5 overflow-hidden px-2.5 py-2 text-[9.5px] leading-snug">
            {CHAT.map((c) => (
              <p key={c.u}>
                <span className="font-semibold" style={{ color: c.c }}>
                  {c.u}
                </span>{" "}
                <span className="text-white/75">{c.m}</span>
              </p>
            ))}
            <AnimatePresence mode="popLayout">
              <motion.div
                key={i}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease: EASE }}
                className="rounded-md p-1.5 text-black"
                style={{ background: "linear-gradient(135deg,#feeae1,#ffb4a2 55%,#c0cef2)" }}
              >
                <p className="text-[9.5px] font-bold">
                  {tip.name} · {tip.amount}
                </p>
                <p className="text-[9px] text-black/75">{tip.msg}</p>
              </motion.div>
            </AnimatePresence>
          </div>
          <p className="m-2 rounded-full bg-white/[0.06] px-2.5 py-1.5 text-[9px] text-white/35">Chat…</p>
        </div>
      </div>
    </div>
  );
}
