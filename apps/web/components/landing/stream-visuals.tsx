"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { MediaArt } from "../media";
import { StyledQr } from "../styled-qr";
import { EASE } from "./motion";

/** Every step visual is drawn on the same fixed 600×520 canvas, then scaled to the column, so all three are
 *  exactly the same size wherever they appear. */
const W = 600;
const H = 520;
const FRAME_SHADOW = "0 40px 100px -30px rgb(0 0 0 / 0.9), 0 0 0 1px rgb(0 0 0 / 0.6)";

export function StepFrame({ children, maxVh }: { children: ReactNode; /** cap the height at this share of the viewport */ maxVh?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const byWidth = el.parentElement ? el.parentElement.clientWidth / W : 1;
      const byHeight = maxVh ? (window.innerHeight * maxVh) / H : Infinity;
      setK(Math.min(1, byWidth, byHeight));
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (el.parentElement) ro.observe(el.parentElement);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [maxVh]);
  return (
    // The canvas is absolutely positioned so its fixed 600px width never stretches the layout; only its
    // scaled size shows (and its shadow isn't clipped).
    <div ref={ref} className="relative mx-auto" style={{ width: W * k, height: H * k }}>
      <div className="absolute top-0 left-0" style={{ width: W, height: H, transform: `scale(${k})`, transformOrigin: "top left" }}>
        {children}
      </div>
    </div>
  );
}

function TitleBar({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex shrink-0 items-center gap-1.5 border-b border-black/50 bg-[#25272d] px-3 py-2.5">
      <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
      <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
      <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
      <span className="absolute inset-x-0 flex justify-center text-[10.5px] text-white/55">{children}</span>
    </div>
  );
}

const STREAMER = "/demo/stream-poster.jpg";
/* Clip: Alena Darmel on Pexels (Pexels License, free for commercial use), 6 s, 960×540. */
const STREAM_VIDEO = "/demo/stream.mp4";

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

/** The stream clip: shows the poster until the step nears the screen, then loads (1.9 MB) and loops, muted. */
function LazyVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && setNear(true), { rootMargin: "400px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <video
      ref={ref}
      src={near ? STREAM_VIDEO : undefined}
      poster={STREAMER}
      autoPlay
      muted
      loop
      playsInline
      preload="none"
      aria-label="A streamer live on camera with a viewer's tip alert on screen"
      className="absolute inset-0 h-full w-full object-cover"
    />
  );
}

/** The streamer's face, cropped from the clip's poster frame. */
function Avatar() {
  return <span aria-hidden className="absolute inset-0" style={{ backgroundImage: `url(${STREAMER})`, backgroundSize: "430% auto", backgroundPosition: "66% 33%" }} />;
}

function QrWidget({ small = false }: { small?: boolean }) {
  return (
    <div className={`rounded-md bg-white text-center text-black shadow-lg ${small ? "p-1" : "p-1.5"}`}>
      <StyledQr value="https://ownstream.in/@arjun" className={small ? "h-9 w-9" : "h-12 w-12"} />
      <p className={`mt-0.5 font-semibold ${small ? "text-[6px]" : "text-[7.5px]"}`}>Scan to tip</p>
    </div>
  );
}

/** Tips paired, in order, with the Indian reaction GIFs in PICKS. */
const GIF_TIPS = [
  { name: "Rahul", amount: "₹500", msg: "Shabbash bhai! 🔥" },
  { name: "Priya", amount: "₹402", msg: "Naacho naacho, W stream" },
  { name: "Karan", amount: "₹425", msg: "Kya clutch tha!" },
  { name: "Aman", amount: "₹251", msg: "Mast joke mara 😂" },
];

/** An on-stream tip alert as the ownStream overlay draws it, with one of the Indian reaction GIFs. */
function GifAlert({ k, small = false }: { k: number; small?: boolean }) {
  const t = GIF_TIPS[k]!;
  const g = PICKS[k]!;
  return (
    <div className="text-center" style={{ textShadow: "0 2px 10px rgb(0 0 0 / 0.8)" }}>
      <div className={`relative mx-auto aspect-[16/10] overflow-hidden rounded-md bg-white/5 shadow-lg ${small ? "w-[78%]" : "w-full"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- animated GIF from GIPHY's CDN, shown as-is */}
        <img src={`https://media.giphy.com/media/${g.id}/200w.webp`} alt={g.alt} className="absolute inset-0 h-full w-full object-cover" />
      </div>
      <p className={`mt-1.5 font-semibold text-white ${small ? "text-[11px]" : "text-[14px]"}`}>
        {t.name} <span style={{ color: "#ffb4a2" }}>tipped {t.amount}</span>
      </p>
      <p className={`text-white/80 ${small ? "text-[9px]" : "text-[11px]"}`}>&ldquo;{t.msg}&rdquo;</p>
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

function Dock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-[3px] bg-[#272930]">
      <p className="border-b border-black/40 bg-[#2f323a] px-2 py-1 text-[9px] font-medium text-white/70">{title}</p>
      <div className="flex-1 p-1">{children}</div>
    </div>
  );
}

export function ObsVisual() {
  const obsTip = useCycle(GIF_TIPS.length, 3200);
  const sources = [
    { name: "ownStream alerts", icon: <Globe />, fresh: true },
    { name: "ownStream QR", icon: <Globe />, fresh: true },
    { name: "Webcam", icon: <Eye />, fresh: false },
    { name: "Game Capture", icon: <Eye />, fresh: false },
  ];
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-[#3a3d46] bg-[#1d1e23] text-white" style={{ width: W, height: H, boxShadow: FRAME_SHADOW }}>
      <TitleBar>OBS 31.0.2 - Profile: Arjun - Scenes: Gaming</TitleBar>

      {/* Preview canvas */}
      <div className="shrink-0 bg-[#141518] p-2">
        <div className="relative aspect-video overflow-hidden bg-black">
          {/* The alert source, selected: OBS draws a red transform box with handles. It plays the tips as
              they'd appear on stream, each with one of the real Indian reaction GIFs from the tip page. */}
          <div className="absolute top-1/2 left-1/2 w-[40%] -translate-x-1/2 -translate-y-1/2">
            <div className="relative border border-[#e5484d] p-2">
              {["-top-[3px] -left-[3px]", "-top-[3px] -right-[3px]", "-bottom-[3px] -left-[3px]", "-right-[3px] -bottom-[3px]", "-top-[3px] left-1/2 -translate-x-1/2", "-bottom-[3px] left-1/2 -translate-x-1/2"].map((p) => (
                <span key={p} className={`absolute h-[5px] w-[5px] bg-[#e5484d] ${p}`} />
              ))}
              <AnimatePresence mode="wait">
                <motion.div
                  key={obsTip}
                  initial={{ opacity: 0, y: 10, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.97 }}
                  transition={{ duration: 0.45, ease: EASE }}
                >
                  <GifAlert k={obsTip} small />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
          <motion.div className="absolute right-[3%] bottom-[5%]" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.3, duration: 0.5, ease: EASE }}>
            <QrWidget small />
          </motion.div>
        </div>
      </div>

      {/* Docks */}
      <div className="grid min-h-0 flex-1 grid-cols-[0.8fr_1.25fr_1.25fr_0.9fr] gap-1 px-1 pb-1">
        <Dock title="Scenes">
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
        <Dock title="Controls">
          <p className="mb-[3px] rounded-[2px] bg-[#3b5bab] px-1.5 py-[3px] text-center text-[8.5px] text-white">Stop Streaming</p>
          {["Start Recording", "Studio Mode", "Settings"].map((b) => (
            <p key={b} className="mb-[3px] truncate rounded-[2px] bg-[#3a3d46] px-1.5 py-[3px] text-center text-[8.5px] text-white/80">
              {b}
            </p>
          ))}
        </Dock>
      </div>

      {/* Status bar */}
      <div className="flex shrink-0 items-center justify-end gap-3 border-t border-black/50 bg-[#25272d] px-3 py-1.5 font-mono text-[8.5px] text-white/50">
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 bg-[#3ecf8e]" /> LIVE 00:42:17
        </span>
        <span>REC 00:00:00</span>
        <span>CPU 3.1%</span>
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
  const i = useCycle(GIF_TIPS.length, 3200);
  const tip = GIF_TIPS[i]!;
  const [raised, setRaised] = useState(7140);
  useEffect(() => setRaised((r) => (r > 9000 ? 7140 : r + Number(tip.amount.replace(/\D/g, "")))), [tip]);
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0f0f11] text-white" style={{ width: W, height: H, boxShadow: FRAME_SHADOW }}>
      {/* Player */}
      <div className="relative shrink-0 overflow-hidden bg-black" style={{ height: 338 }}>
        <LazyVideo />
        <div className="absolute top-3 left-3 flex items-center gap-1.5 text-[10px] font-semibold">
          <span className="flex items-center gap-1 rounded-[3px] bg-red-600 px-1.5 py-[2px]">
            <span className="live-dot h-1 w-1 rounded-full bg-white" /> LIVE
          </span>
          <span className="rounded-[3px] bg-black/60 px-1.5 py-[2px] tabular-nums">1,284 watching</span>
        </div>
        <div className="absolute top-[12%] left-[4%] w-[30%]">
          <AnimatePresence mode="wait">
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 14, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ duration: 0.5, ease: EASE }}
            >
              <GifAlert k={i} />
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="absolute right-[3%] bottom-[15%]">
          <QrWidget />
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pt-6 pb-2">
          <div className="h-[3px] rounded-full bg-red-600" />
          <div className="mt-2 flex items-center gap-3 text-white/90">
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
              <rect x="3" y="2" width="3.5" height="12" rx="1" />
              <rect x="9.5" y="2" width="3.5" height="12" rx="1" />
            </svg>
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
              <path d="M2 6h3l4-3.5v11L5 10H2z" />
              <path d="M11 5.5a3.5 3.5 0 0 1 0 5" stroke="currentColor" strokeWidth="1.4" fill="none" />
            </svg>
            <span className="flex items-center gap-1 text-[10px] font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-red-600" /> Live
            </span>
            <span className="ml-auto text-[10px] text-white/70">1080p60</span>
          </div>
        </div>
      </div>

      {/* Below the player: channel + tip goal, and live chat */}
      <div className="grid min-h-0 flex-1 grid-cols-[1fr_230px]">
        <div className="flex flex-col justify-between p-4">
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full ring-2 ring-red-600">
              <Avatar />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold">Ranked grind till Conqueror 🔥 | !tip</p>
              <p className="text-[11px] text-white/50">Arjun Plays · BGMI</p>
            </div>
          </div>
          <div>
            <div className="flex items-baseline justify-between text-[11px]">
              <span className="text-white/60">Tip goal · new mic</span>
              <span className="font-semibold tabular-nums">
                ₹{raised.toLocaleString("en-IN")} <span className="font-normal text-white/40">/ ₹10,000</span>
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full"
                style={{ background: "linear-gradient(90deg,#ffb4a2,#c0cef2)", boxShadow: "0 0 12px rgb(255 180 162 / 0.6)" }}
                animate={{ width: `${raised / 100}%` }}
                transition={{ duration: 0.9, ease: EASE }}
              />
            </div>
          </div>
        </div>
        <div className="flex min-h-0 flex-col border-l border-white/[0.08] bg-[#141416]">
          <div className="flex flex-1 flex-col justify-end gap-1.5 overflow-hidden px-3 py-2.5 text-[10.5px] leading-snug">
            {CHAT.slice(1).map((c) => (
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
                className="rounded-md px-2 py-1.5 text-black"
                style={{ background: "linear-gradient(135deg,#feeae1,#ffb4a2 55%,#c0cef2)" }}
              >
                <p className="text-[10.5px] font-bold">
                  {tip.name} · {tip.amount}
                </p>
                <p className="text-[10px] text-black/75">{tip.msg}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────── Step 1: the creator's tip page ───────────── */

/* Real Indian reaction GIFs, loaded from GIPHY (credited in the picker). */
const PICKS = [
  { id: "24MC33ucLFFqaqSzAB", alt: "R. Madhavan clapping: Shabbash!" },
  { id: "GdPA2AtCNjKCMz9nuk", alt: "Sunny Deol dancing: Oh bhai, naacho naacho" },
  { id: "xUySTzTHMzFzBYcqLS", alt: "Johnny Lever looking shocked" },
  { id: "AGGcmjQuwPHvvpotns", alt: "Hera Pheri: Mast joke mara re" },
];

export function TipVisual() {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0f0f11] text-white" style={{ width: W, height: H, boxShadow: FRAME_SHADOW }}>
      <div className="flex shrink-0 items-center gap-3 border-b border-black/50 bg-[#25272d] px-3 py-2">
        <span className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        </span>
        <span className="mx-auto flex w-64 items-center justify-center gap-1.5 rounded-md bg-black/30 px-3 py-1 font-mono text-[10.5px] text-white/60">
          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          ownstream.in/@arjun
        </span>
        <span className="w-[42px]" />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[210px_1fr]">
        {/* Creator */}
        <div className="flex flex-col border-r border-white/[0.08] bg-[#121214] p-5">
          <div className="relative h-16 w-16 overflow-hidden rounded-full ring-2 ring-red-600 ring-offset-2 ring-offset-[#121214]">
            <Avatar />
          </div>
          <p className="mt-3 text-[17px] font-semibold tracking-tight">Arjun Plays</p>
          <p className="text-[12px] text-white/50">@arjun · BGMI & horror</p>
          <span className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-red-600/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-red-500">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-red-500" /> LIVE now
          </span>
          <p className="mt-6 text-[10.5px] font-medium tracking-wide text-white/40 uppercase">Recent tips</p>
          <ul className="mt-2 space-y-2.5">
            {TIPS.map((t, k) => (
              <motion.li
                key={t.name}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + k * 0.12, duration: 0.6, ease: EASE }}
                className="flex items-center gap-2"
              >
                <MediaArt id={t.art} className="h-7 w-7 shrink-0" />
                <span className="min-w-0 leading-tight">
                  <span className="block text-[11.5px] font-medium">
                    {t.name} <span style={{ color: "#ffb4a2" }}>{t.amount}</span>
                  </span>
                  <span className="block truncate text-[10px] text-white/45">{t.msg}</span>
                </span>
              </motion.li>
            ))}
          </ul>
        </div>

        {/* Tip form */}
        <div className="flex flex-col p-5">
          <p className="text-[17px] font-semibold tracking-tight">Send a tip</p>
          <p className="text-[11.5px] text-white/50">Shows on stream in about a second</p>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {["₹50", "₹100", "₹200", "₹500"].map((a, k) => (
              <span key={a} className={`rounded-lg py-2 text-center text-[13px] font-semibold ${k === 3 ? "bg-white text-black" : "bg-white/[0.06] text-white/80"}`}>
                {a}
              </span>
            ))}
          </div>
          <p className="mt-3.5 text-[11px] text-white/50">Your name</p>
          <p className="mt-1 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[13px]">Rahul</p>
          <p className="mt-3.5 flex items-baseline justify-between text-[11px] text-white/50">
            Pick a GIF <span className="text-[9px] tracking-wide text-white/30 uppercase">via GIPHY</span>
          </p>
          <div className="mt-1.5 grid grid-cols-4 gap-2">
            {PICKS.map((g, k) => (
              <span
                key={g.id}
                className={`relative aspect-square overflow-hidden rounded-lg bg-white/[0.04] ${k === 0 ? "ring-2 ring-[#ffb4a2] ring-offset-2 ring-offset-[#0f0f11]" : "opacity-75"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- animated GIF from GIPHY's CDN, shown as-is */}
                <img src={`https://media.giphy.com/media/${g.id}/200w.webp`} alt={g.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              </span>
            ))}
          </div>
          <p className="mt-3 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[13px]">GG! Keep it up 🔥</p>
          <div className="btn-grad mt-auto rounded-full py-2.5 text-center text-[13px] font-semibold">Pay ₹500 with any UPI app</div>
        </div>
      </div>
    </div>
  );
}
