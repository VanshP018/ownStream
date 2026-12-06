import type { CSSProperties, ReactNode } from "react";
import { mediaById } from "@ownstream/shared";

/**
 * Artwork for the built-in stickers and GIFs viewers can attach to a tip (catalog: @ownstream/shared media.ts).
 * Everything is drawn here as SVG (original art in a meme style, no third-party images). "GIFs" are the same
 * characters with a looping animation, so they play smoothly in OBS at any size and cost nothing to host.
 */
type Art = "kiss" | "shiba" | "sheesh" | "dead" | "crown" | "gg" | "fire" | "heart" | "clown" | "rocket" | "lol" | "sus";
type Anim = "bounce" | "shake" | "wiggle" | "pulse" | "spin" | "flicker";

const LOOK: Record<string, { art: Art; caption: string; bg: [string, string]; anim?: Anim }> = {
  kiss: { art: "kiss", caption: "*Muah*", bg: ["#8a6a55", "#4d3a2f"] },
  shiba: { art: "shiba", caption: "much wow", bg: ["#f6c177", "#d9822b"] },
  sheesh: { art: "sheesh", caption: "SHEESH", bg: ["#5b8def", "#283c8f"] },
  dead: { art: "dead", caption: "I'M DEAD", bg: ["#3b3b46", "#121217"] },
  crown: { art: "crown", caption: "W", bg: ["#7c3aed", "#3b1a7a"] },
  gg: { art: "gg", caption: "GG", bg: ["#22c55e", "#0f766e"] },
  fire: { art: "fire", caption: "LIT", bg: ["#3a1408", "#120604"] },
  heart: { art: "heart", caption: "LOVE U", bg: ["#ffb3c6", "#f472b6"] },
  clown: { art: "clown", caption: "CLOWN", bg: ["#fde68a", "#f59e0b"] },
  rocket: { art: "rocket", caption: "TO THE MOON", bg: ["#1e1b4b", "#0b0a24"] },
  lol: { art: "lol", caption: "LMAO", bg: ["#fb923c", "#ea580c"] },
  sus: { art: "sus", caption: "SUS", bg: ["#1f2937", "#030712"] },
  "gif-hype": { art: "crown", caption: "HYPE", bg: ["#a855f7", "#4c1d95"], anim: "bounce" },
  "gif-clap": { art: "gg", caption: "CLAP CLAP", bg: ["#10b981", "#065f46"], anim: "shake" },
  "gif-vibe": { art: "shiba", caption: "VIBING", bg: ["#fbbf24", "#d97706"], anim: "wiggle" },
  "gif-omg": { art: "sheesh", caption: "OMG", bg: ["#60a5fa", "#1e3a8a"], anim: "pulse" },
  "gif-bruh": { art: "dead", caption: "BRUH", bg: ["#4b5563", "#111827"], anim: "spin" },
  "gif-ily": { art: "heart", caption: "ILY", bg: ["#fda4af", "#e11d48"], anim: "pulse" },
  "gif-onfire": { art: "fire", caption: "ON FIRE", bg: ["#451a03", "#0c0402"], anim: "flicker" },
  "gif-mwah": { art: "kiss", caption: "*MWAH*", bg: ["#a1887f", "#4e342e"], anim: "wiggle" },
};

/** Cartoon art per character, in a 120 × 120 space (caption sits along the bottom). */
const ART: Record<Art, ReactNode> = {
  // Cat with closed eyes and puckered lips, little heart
  kiss: (
    <>
      <path d="M30 40 L38 16 L52 34 Z M90 40 L82 16 L68 34 Z" fill="#f1e7df" stroke="#3a2a22" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M35 33 L39 22 L46 31 Z M85 33 L81 22 L74 31 Z" fill="#f4a8b6" />
      <ellipse cx="60" cy="58" rx="34" ry="30" fill="#f1e7df" stroke="#3a2a22" strokeWidth="2.5" />
      <path d="M38 34 Q60 22 82 34 Q72 46 60 44 Q48 46 38 34Z" fill="#7a6658" />
      <path d="M44 56 q6 -5 12 0 M64 56 q6 -5 12 0" stroke="#3a2a22" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <ellipse cx="60" cy="72" rx="6" ry="5" fill="#e27a8f" stroke="#3a2a22" strokeWidth="2" />
      <path d="M60 64 l-3 -3 h6 z" fill="#c06275" />
      <path d="M26 64 h10 M26 70 h10 M84 64 h10 M84 70 h10" stroke="#3a2a22" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M92 30 c3 -6 11 -3 8 3 c-1 3 -8 8 -8 8 s-7 -5 -8 -8 c-3 -6 5 -9 8 -3z" fill="#ff4d6d" />
    </>
  ),
  // Shiba with side-eye
  shiba: (
    <>
      <path d="M28 44 L34 14 L52 34 Z M92 44 L86 14 L68 34 Z" fill="#e8a04a" stroke="#5a3410" strokeWidth="2.5" strokeLinejoin="round" />
      <ellipse cx="60" cy="58" rx="36" ry="31" fill="#e8a04a" stroke="#5a3410" strokeWidth="2.5" />
      <ellipse cx="60" cy="72" rx="24" ry="16" fill="#fff4e2" />
      <ellipse cx="46" cy="54" rx="6" ry="4.5" fill="#fff" stroke="#5a3410" strokeWidth="1.5" />
      <ellipse cx="74" cy="54" rx="6" ry="4.5" fill="#fff" stroke="#5a3410" strokeWidth="1.5" />
      <circle cx="49" cy="54" r="2.6" fill="#2a1a0c" />
      <circle cx="77" cy="54" r="2.6" fill="#2a1a0c" />
      <path d="M40 46 q6 -3 12 1 M68 47 q6 -4 12 -1" stroke="#5a3410" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="60" cy="66" rx="5" ry="3.6" fill="#2a1a0c" />
      <path d="M60 70 v4 q-6 5 -11 1 M60 74 q6 5 11 1" stroke="#2a1a0c" strokeWidth="2" fill="none" strokeLinecap="round" />
    </>
  ),
  // Wide-eyed shocked face
  sheesh: (
    <>
      <circle cx="60" cy="56" r="34" fill="#ffd23f" stroke="#7a5200" strokeWidth="2.5" />
      <circle cx="47" cy="50" r="9" fill="#fff" stroke="#7a5200" strokeWidth="2" />
      <circle cx="73" cy="50" r="9" fill="#fff" stroke="#7a5200" strokeWidth="2" />
      <circle cx="47" cy="51" r="3.6" fill="#2a1a0c" />
      <circle cx="73" cy="51" r="3.6" fill="#2a1a0c" />
      <path d="M38 37 q8 -6 16 -2 M66 35 q8 -4 16 2" stroke="#7a5200" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <ellipse cx="60" cy="72" rx="8" ry="10" fill="#7a2e12" stroke="#5a2008" strokeWidth="2" />
      <path d="M90 36 q4 8 0 12 q-4 -4 0 -12z" fill="#7ec8ff" />
    </>
  ),
  // Cartoon skull
  dead: (
    <>
      <path d="M30 52 a30 30 0 0 1 60 0 v12 q0 6 -6 6 h-4 v8 h-40 v-8 h-4 q-6 0 -6 -6z" fill="#f4f1ea" stroke="#1d1d22" strokeWidth="2.5" strokeLinejoin="round" />
      <ellipse cx="47" cy="54" rx="8" ry="9" fill="#1d1d22" />
      <ellipse cx="73" cy="54" rx="8" ry="9" fill="#1d1d22" />
      <path d="M60 62 l-4 8 h8 z" fill="#1d1d22" />
      <path d="M50 78 v-6 M57 78 v-6 M64 78 v-6 M71 78 v-6" stroke="#1d1d22" strokeWidth="2" strokeLinecap="round" />
      <path d="M86 28 l6 -6 M90 36 l8 -2 M80 24 l1 -8" stroke="#ffd23f" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  // Gold crown with sparkles
  crown: (
    <>
      <path d="M26 72 L32 36 L48 54 L60 28 L72 54 L88 36 L94 72 Z" fill="#ffc83d" stroke="#8a5a00" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="26" y="72" width="68" height="10" rx="3" fill="#f2a900" stroke="#8a5a00" strokeWidth="2.5" />
      <circle cx="60" cy="60" r="5" fill="#ef4444" stroke="#8a5a00" strokeWidth="1.5" />
      <circle cx="42" cy="66" r="3.5" fill="#22c55e" />
      <circle cx="78" cy="66" r="3.5" fill="#3b82f6" />
      <path d="M20 30 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3z M100 22 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2z" fill="#fff6c2" />
    </>
  ),
  // Two clapping hands
  gg: (
    <>
      <g transform="rotate(-18 46 58)">
        <rect x="32" y="34" width="26" height="40" rx="12" fill="#ffcf9e" stroke="#7a4a1c" strokeWidth="2.5" />
        <path d="M38 34 v-8 M45 34 v-10 M52 34 v-8" stroke="#7a4a1c" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <g transform="rotate(18 74 58)">
        <rect x="62" y="34" width="26" height="40" rx="12" fill="#ffcf9e" stroke="#7a4a1c" strokeWidth="2.5" />
        <path d="M68 34 v-8 M75 34 v-10 M82 34 v-8" stroke="#7a4a1c" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <path d="M60 18 v-6 M48 22 l-4 -5 M72 22 l4 -5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  // Flame
  fire: (
    <>
      <path d="M60 14 C70 30 86 38 86 62 a26 26 0 0 1 -52 0 c0 -12 6 -20 12 -26 c0 10 4 16 10 18 c-4 -14 0 -28 -6 -40z" fill="#ff7a1a" stroke="#7a2a00" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M60 46 c6 8 14 12 14 22 a14 14 0 0 1 -28 0 c0 -6 4 -10 8 -14 c0 6 2 8 6 9 c-2 -6 0 -12 0 -17z" fill="#ffd23f" />
    </>
  ),
  // Big heart with shine
  heart: (
    <>
      <path d="M60 86 C30 66 22 50 26 38 c4 -14 22 -18 34 -4 c12 -14 30 -10 34 4 c4 12 -4 28 -34 48z" fill="#ff4d6d" stroke="#7a1028" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M38 40 q4 -8 12 -6" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8" />
    </>
  ),
  // Clown face
  clown: (
    <>
      <circle cx="34" cy="42" r="12" fill="#ff4d6d" /><circle cx="86" cy="42" r="12" fill="#3b82f6" /><circle cx="60" cy="26" r="10" fill="#22c55e" />
      <circle cx="60" cy="56" r="30" fill="#fff7ef" stroke="#5a3a2a" strokeWidth="2.5" />
      <path d="M44 46 l8 4 M76 46 l-8 4" stroke="#1d1d22" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="48" cy="54" r="3" fill="#1d1d22" /><circle cx="72" cy="54" r="3" fill="#1d1d22" />
      <circle cx="60" cy="63" r="6" fill="#ef4444" stroke="#7a1028" strokeWidth="1.5" />
      <path d="M44 72 q16 12 32 0" stroke="#ef4444" strokeWidth="4" fill="none" strokeLinecap="round" />
    </>
  ),
  // Rocket
  rocket: (
    <>
      <path d="M60 12 c14 10 18 30 14 50 h-28 c-4 -20 0 -40 14 -50z" fill="#f4f4f5" stroke="#1d1d22" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="60" cy="36" r="7" fill="#5b8def" stroke="#1d1d22" strokeWidth="2" />
      <path d="M46 52 l-10 14 h12z M74 52 l10 14 h-12z" fill="#ef4444" stroke="#1d1d22" strokeWidth="2" strokeLinejoin="round" />
      <path d="M52 64 q8 22 16 0z" fill="#ffb02e" />
      <circle cx="26" cy="24" r="2" fill="#fff" /><circle cx="96" cy="30" r="2.5" fill="#fff" /><circle cx="92" cy="70" r="1.8" fill="#fff" />
    </>
  ),
  // Crying-laughing face
  lol: (
    <>
      <circle cx="60" cy="56" r="34" fill="#ffd23f" stroke="#7a5200" strokeWidth="2.5" />
      <path d="M40 48 q6 -8 14 0 M66 48 q6 -8 14 0" stroke="#5a3a00" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M40 62 q20 26 40 0z" fill="#7a2e12" stroke="#5a2008" strokeWidth="2" strokeLinejoin="round" />
      <path d="M46 64 h28 v3 q-14 4 -28 0z" fill="#fff" />
      <path d="M34 50 q-10 6 -8 18 q8 -2 10 -12z M86 50 q10 6 8 18 q-8 -2 -10 -12z" fill="#7ec8ff" />
    </>
  ),
  // Side-eye crewmate-ish blob (original)
  sus: (
    <>
      <path d="M38 88 v-40 a22 24 0 0 1 44 0 v40 h-14 v-10 h-16 v10z" fill="#ef4444" stroke="#5a0f0f" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="82" y="52" width="10" height="24" rx="4" fill="#c53030" stroke="#5a0f0f" strokeWidth="2.5" />
      <rect x="54" y="36" width="30" height="16" rx="8" fill="#9bd8ff" stroke="#5a0f0f" strokeWidth="2.5" />
      <path d="M60 40 h12" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
};

/** Renders a sticker or GIF by catalog id. Unknown ids render nothing. */
export function MediaArt({ id, className = "h-28 w-28", style }: { id: string | null | undefined; className?: string; style?: CSSProperties }) {
  const item = mediaById(id);
  const look = item && LOOK[item.id];
  if (!item || !look) return null;
  const [a, b] = look.bg;
  const grad = `media-bg-${item.id}`;
  const cap = look.caption;
  return (
    <svg viewBox="0 0 120 120" className={className} style={style} role="img" aria-label={`${item.label} ${item.kind === "gif" ? "GIF" : "sticker"}`}>
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="22" fill={`url(#${grad})`} />
      <g className={look.anim ? `media-anim media-${look.anim}` : undefined}>{ART[look.art]}</g>
      {/* Classic meme caption: white, heavy, black outline */}
      <text
        x="60"
        y="108"
        textAnchor="middle"
        fontFamily="Impact, Haettenschweiler, 'Arial Narrow Bold', 'Arial Black', sans-serif"
        fontWeight="900"
        fontSize={cap.length > 9 ? 14 : cap.length > 6 ? 17 : 21}
        fill="#fff"
        stroke="#000"
        strokeWidth="4"
        paintOrder="stroke"
        strokeLinejoin="round"
        letterSpacing="0.5"
      >
        {cap}
      </text>
    </svg>
  );
}
