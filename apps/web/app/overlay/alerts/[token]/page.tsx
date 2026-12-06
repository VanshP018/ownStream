"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { formatMoney, type AlertPayload } from "@ownstream/shared";
import { useOverlaySocket } from "@/lib/overlay-socket";
import { MediaArt } from "@/components/media";

/** Super Chat-style colour tiers by amount (₹). */
function tier(amountMinor: number) {
  const r = amountMinor / 100;
  if (r >= 2000) return { bg: "from-[#e62117] to-[#b3120c]", ring: "shadow-[0_0_60px_#e6211799]" };
  if (r >= 1000) return { bg: "from-[#e91e63] to-[#ad1457]", ring: "shadow-[0_0_50px_#e91e6388]" };
  if (r >= 500) return { bg: "from-[#f57c00] to-[#e65100]", ring: "shadow-[0_0_40px_#f57c0077]" };
  if (r >= 200) return { bg: "from-[#ffca28] to-[#ffa000]", ring: "shadow-[0_0_30px_#ffca2866]" };
  if (r >= 100) return { bg: "from-[#1de9b6] to-[#00bfa5]", ring: "" };
  return { bg: "from-[#1e88e5] to-[#1565c0]", ring: "" };
}

function playChime() {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    [880, 1318.5, 1760].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.25, now + i * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.6);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.7);
    });
    setTimeout(() => void ctx.close(), 1500);
  } catch {
    /* audio blocked (normal in a browser tab before interaction; OBS allows it) */
  }
}

/** Best-effort browser TTS. Resolves when speech ends (or immediately if unsupported). */
function speak(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window) || !text) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = /[ऀ-ॿ]/.test(text) ? "hi-IN" : "en-IN";
    u.rate = 1;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
    setTimeout(resolve, 20_000); // never block the queue on a stuck voice
  });
}

export default function AlertsOverlay({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [alert, setAlert] = useState<AlertPayload | null>(null);
  const [phase, setPhase] = useState<"in" | "out">("in");
  const finishRef = useRef<((state: "shown" | "skipped") => void) | null>(null);
  const showingRef = useRef<string | null>(null);

  const { state, send } = useOverlaySocket(token, (msg) => {
    if (msg.type === "alert.show") void show(msg.alert);
    if (msg.type === "control.skip") finishRef.current?.("skipped");
  });

  const show = useCallback(
    async (a: AlertPayload) => {
      if (showingRef.current === a.tipId) return; // duplicate delivery of what's already on screen
      // If a different alert is somehow still up, close it out first.
      finishRef.current?.("skipped");
      showingRef.current = a.tipId;
      let done = false;
      let timer: ReturnType<typeof setTimeout>;
      const finish = (s: "shown" | "skipped") => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (s === "skipped") window.speechSynthesis?.cancel();
        setPhase("out");
        setTimeout(() => {
          if (showingRef.current === a.tipId) showingRef.current = null;
          setAlert((cur) => (cur?.tipId === a.tipId ? null : cur));
          send({ type: "alert.ack", tipId: a.tipId, state: s });
        }, 400);
        finishRef.current = null;
      };
      finishRef.current = finish;

      setPhase("in");
      setAlert(a);
      if (a.sound) playChime();
      const minTime = new Promise<void>((r) => (timer = setTimeout(r, a.durationMs)));
      const tts = a.tts ? new Promise<void>((r) => setTimeout(r, 900)).then(() => speak(`${a.name} says: ${a.message}`)) : Promise.resolve();
      await Promise.all([minTime, tts]);
      finish("shown");
    },
    [send],
  );

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  if (state === "invalid") {
    return (
      <div className="m-4 inline-block rounded-lg bg-black/70 px-3 py-2 text-sm text-white">
        OwnStream: this overlay URL is invalid or was rotated. Copy the new one from your dashboard.
      </div>
    );
  }
  if (!alert) return null;

  const t = tier(alert.amountMinor);
  return (
    <div className="flex h-dvh w-dvw items-start justify-center pt-[6vh]">
      <div key={alert.tipId} className={`${phase === "in" ? "alert-in" : "alert-out"} flex w-[min(640px,90vw)] flex-col items-center`}>
        {alert.media && (
          <MediaArt id={alert.media} className="mb-4 h-[min(220px,26vh)] w-[min(220px,26vh)] drop-shadow-[0_18px_40px_rgb(0_0_0/0.6)]" />
        )}
      <div className={`w-full overflow-hidden rounded-2xl ${t.ring}`}>
        <div className={`bg-gradient-to-r ${t.bg} flex items-center justify-between gap-4 px-6 py-4`}>
          <span className="truncate text-2xl font-extrabold text-white drop-shadow">{alert.name}</span>
          <span className="shrink-0 text-3xl font-black text-white drop-shadow">{formatMoney(alert.amountMinor)}</span>
        </div>
        {alert.message && (
          <div className="bg-black/80 px-6 py-4 text-2xl leading-snug font-semibold break-words text-white">{alert.message}</div>
        )}
      </div>
      </div>
    </div>
  );
}
