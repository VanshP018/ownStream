"use client";

import { useEffect, useSyncExternalStore } from "react";

/* "Voxel Revolution" by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0.
   Credited in the footer. The file only downloads when the visitor turns the sound on. */
const SRC = "/audio/anthem.mp3";
const VOLUME = 0.45;

/* One player for the whole site, so music started on the homepage keeps going into sign-in. It stops when
   the visitor lands on a page with no sound switch (e.g. the dashboard), so it never plays without a way off. */
let audio: HTMLAudioElement | null = null;
let playing = false;
let fade = 0;
let switches = 0;
let stopTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function ramp(to: number, ms: number, done?: () => void) {
  const a = audio;
  if (!a) return;
  cancelAnimationFrame(fade);
  const from = a.volume;
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / ms);
    // Clamp: floating-point rounding can land a hair outside 0..1, and browsers throw on that.
    a.volume = Math.min(1, Math.max(0, from + (to - from) * t));
    if (t < 1) fade = requestAnimationFrame(step);
    else done?.();
  };
  fade = requestAnimationFrame(step);
}

async function setPlaying(on: boolean) {
  if (on) {
    if (!audio) {
      audio = new Audio(SRC);
      audio.loop = true;
      audio.volume = 0;
    }
    playing = true;
    emit();
    try {
      await audio.play();
      ramp(VOLUME, 1200);
    } catch {
      playing = false;
      emit();
    }
  } else {
    playing = false;
    emit();
    ramp(0, 600, () => audio?.pause());
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Small floating sound switch: off by default (browsers block sound until a tap), fades the track in and out. */
export function SoundToggle() {
  const on = useSyncExternalStore(
    subscribe,
    () => playing,
    () => false,
  );

  // Count mounted switches; when the last one goes away and the next page doesn't bring one back, fade out.
  useEffect(() => {
    switches++;
    clearTimeout(stopTimer);
    return () => {
      switches--;
      stopTimer = setTimeout(() => {
        if (switches === 0 && playing) void setPlaying(false);
      }, 400);
    };
  }, []);

  return (
    // The wrapper does the floating: .card-site sets position: relative, which would override `fixed`.
    <div className="fixed bottom-5 left-5 z-40">
      <button
        type="button"
        onClick={() => void setPlaying(!on)}
        aria-pressed={on}
        aria-label={on ? "Turn music off" : "Turn music on"}
        title="Music: “Voxel Revolution” by Kevin MacLeod (CC BY 4.0)"
        className="card-site group flex items-center gap-2.5 rounded-full py-2 pr-4 pl-3 text-[13px] text-muted transition-colors hover:text-ink"
      >
        <span className="flex h-4 items-end gap-[2px]" aria-hidden>
          {[0.55, 1, 0.7, 0.85].map((h, i) => (
            <span
              key={i}
              className={`w-[3px] rounded-full bg-[linear-gradient(180deg,#feeae1,#ffb4a2)] ${on ? "sound-bar" : ""}`}
              style={{ height: on ? `${h * 100}%` : "3px", animationDelay: `${i * -0.18}s`, transition: "height 0.4s ease" }}
            />
          ))}
        </span>
        {on ? "Sound on" : "Sound off"}
      </button>
    </div>
  );
}
