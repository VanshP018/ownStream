import { LogoMark } from "./logo";
import { MediaArt } from "./media";

/** "Add to your tip" options shown in the mock (icons are 24px line paths). */
const ATTACH = [
  { label: "Message", icon: <path d="M5 5h14v10H9l-4 4z" /> },
  { label: "GIF", icon: <><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><path d="M9 12h-2v-1.5M11.5 9.5v5M14.5 14.5v-5h2.5M14.5 12h2" /></> },
  { label: "Sticker", icon: <><path d="M20 12a8 8 0 1 1-8-8h8z" /><path d="M9 10h.01M15 10h.01M9 14.5a4 4 0 0 0 6 0" /></> },
];

/** Real built-in GIFs from the catalog (components/media.tsx); the middle one is "picked". */
const GIFS = ["gif-vibe", "gif-hype", "gif-omg", "gif-clap"];

/**
 * Product shot of a creator's tip page inside a browser window, with a floating "tip on stream" alert and a
 * "read aloud" chip. Static markup (no data), lightly animated; shows only features ownStream really has (stickers and GIFs included).
 */
export function TipPageMock() {
  return (
    <div className="relative mx-auto w-full max-w-[440px] pt-10 pb-10 sm:pt-12">
      {/* Browser window */}
      <div className="glass relative overflow-hidden rounded-[1.5rem]">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <span className="flex gap-1.5" aria-hidden>
            <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
            <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
            <span className="h-3 w-3 rounded-full bg-[#28c840]" />
          </span>
          <span className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-white/[0.03] px-3 py-1.5 font-mono text-xs text-muted">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
            <span className="truncate">ownstream.in/@kavya</span>
          </span>
        </div>

        <div className="px-5 pt-6 pb-5 sm:px-6">
          {/* Creator */}
          <div className="text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-brand-2 to-brand text-2xl font-bold text-black">K</span>
            <p className="mt-3 text-xl font-bold tracking-tight text-ink">Tip Kavya Plays</p>
            <p className="text-sm text-muted">@kavya</p>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-red-400/30 bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-300">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-red-400" /> LIVE
            </span>
          </div>

          {/* Form */}
          <div className="mt-5 rounded-2xl border border-line bg-white/[0.02] p-4">
            <p className="text-xs text-muted">Tip amount (₹)</p>
            <div className="mt-1.5 flex items-baseline gap-2 rounded-xl border border-line bg-white/[0.03] px-3 py-2.5">
              <span className="text-lg text-faint">₹</span>
              <span className="text-2xl font-bold text-ink tabular-nums">500</span>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {["₹50", "₹100", "₹200", "₹500"].map((a, i) => (
                <span
                  key={a}
                  className={`rounded-lg py-1.5 text-center text-sm font-semibold ${i === 3 ? "bg-brand text-white" : "bg-white/[0.05] text-ink/80"}`}
                >
                  {a}
                </span>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">Your name</p>
            <p className="mt-1.5 rounded-xl border border-line bg-white/[0.03] px-3 py-2 text-sm text-ink">Rahul</p>
            <p className="mt-3 text-xs text-muted">Add to your tip</p>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {ATTACH.map(({ label, icon }) => {
                const on = label === "GIF";
                return (
                  <span
                    key={label}
                    className={`flex flex-col items-center gap-1 rounded-xl border py-2 text-[11px] font-medium ${on ? "border-brand/70 bg-brand/10 text-brand" : "border-line bg-white/[0.02] text-muted"}`}
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      {icon}
                    </svg>
                    {label}
                  </span>
                );
              })}
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {GIFS.map((g, i) => (
                <span
                  key={g}
                  className={`relative rounded-xl ${i === 1 ? "ring-2 ring-brand ring-offset-2 ring-offset-[var(--color-panel)]" : ""}`}
                >
                  <MediaArt id={g} className="block h-auto w-full" />
                  {i === 1 && (
                    <span className="absolute -top-1.5 -right-1.5 grid h-5 w-5 place-items-center rounded-full bg-brand text-[11px] font-bold text-white">✓</span>
                  )}
                </span>
              ))}
            </div>
            <p className="mt-2 rounded-xl border border-line bg-white/[0.03] px-3 py-2 text-sm text-ink">GG! Keep it up 🔥</p>
            <div className="mt-4 rounded-full bg-brand py-2.5 text-center text-sm font-semibold text-white shadow-[0_10px_30px_-10px_rgb(255_122_61/0.7)]">
              Pay ₹500 with UPI
            </div>
          </div>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-faint">
            <LogoMark className="h-3.5 w-3.5" /> Powered by ownStream · paid to the creator&apos;s bank
          </p>
        </div>
      </div>

      {/* Floating: the tip as it appears on stream */}
      <div className="float absolute -top-1 -right-2 w-[78%] rotate-[2deg] rounded-2xl border border-white/10 bg-[#111114] p-3.5 shadow-2xl shadow-black/60 sm:-right-10 sm:w-[72%]">
        <div className="flex items-center gap-3">
          <MediaArt id="gif-hype" className="h-11 w-11 shrink-0" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">Rahul tipped ₹500</p>
            <p className="truncate text-xs text-white/70">&ldquo;GG! Keep it up 🔥&rdquo;</p>
          </div>
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
          <div className="mock-progress h-full rounded-full bg-brand" />
        </div>
        <p className="mt-1.5 text-[11px] text-white/50">live on stream</p>
      </div>

      {/* Floating: read-aloud chip */}
      <div className="absolute bottom-0 -left-2 flex -rotate-[2deg] items-center gap-3 rounded-full border border-white/10 bg-[#111114] py-2.5 pr-5 pl-3 shadow-2xl shadow-black/60 sm:-left-10">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-brand/15 text-brand">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M11 5 6 9H3v6h3l5 4z" />
            <path d="M15.5 8.5a5 5 0 0 1 0 7" strokeLinecap="round" />
          </svg>
        </span>
        <span className="flex h-5 items-end gap-[3px]" aria-hidden>
          {[0.5, 0.9, 0.6, 1, 0.7, 0.45].map((h, i) => (
            <span key={i} className="eq-bar w-[3px] rounded-full bg-brand" style={{ height: `${h * 100}%`, animationDelay: `${i * 0.12}s` }} />
          ))}
        </span>
        <span className="text-sm font-medium text-white">Read aloud on stream</span>
      </div>
    </div>
  );
}
