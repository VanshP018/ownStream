/**
 * Message moderation (plan.md §9). Pure functions, no I/O, so they're easy to test.
 *
 * Pipeline: normalise → strip links/phone numbers → detect profanity / blocked words
 * (catching l33t-speak, repeated letters and s p a c e d letters) → mask → decide.
 */

// Matched as a substring of the word's "skeleton" (catches fuckkk, chutiyapa, motherfuckers…).
const STEMS = [
  "fuck", "shit", "bitch", "cunt", "pussy", "asshole", "slut", "whore", "nigg", "fagg", "motherf",
  "chutiy", "chutiye", "madarchod", "maderchod", "behenchod", "bhenchod", "bhosd", "gandu", "randi",
  "lavda", "lauda", "lawda", "bsdk", "chutiya",
  // Devanagari
  "चूतिया", "चुतिया", "मादरचोद", "भेनचोद", "बहनचोद", "भोसड़", "गांडू", "रंडी", "लौड़ा",
];
// Matched only as a whole word: these are short or are substrings of innocent words
// ("chodo" = "leave it", "class" contains "ass", "mc" alone is abuse but "mcdonalds" isn't).
const EXACT = ["dick", "mc", "bc", "mkc", "chod", "lund", "gaand", "retard", "harami", "ass", "cock", "bkl"];

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i" };

const ZERO_WIDTH = /[​-‍⁠﻿]/g;
const URL_RE = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|in|net|org|io|xyz|me|gg|tv|ly|co|app|link|site|info|biz|ru|tk)\b(?:\/\S*)?/gi;
// Indian mobile numbers with any grouping: 9876543210, 98765 43210, +91-987-654-3210
const PHONE_RE = /(?:\+?91[\s-]?)?(?<!\d)[6-9](?:[\s-]?\d){9}(?!\d)/g;

export interface ModerationRules {
  profanityFilter: boolean;
  stripLinks: boolean;
  blockedWords: string[];
}

export type ModerationFlag = "profanity" | "blocked_word" | "link" | "phone";

export interface ModerationResult {
  name: string;
  message: string;
  flags: ModerationFlag[];
}

/** NFKC + strip zero-width + collapse whitespace + cap long character runs at 3. */
export function normalizeText(s: string): string {
  return s
    .normalize("NFKC")
    .replace(ZERO_WIDTH, "")
    .replace(/\s+/g, " ")
    .replace(/(.)\1{3,}/gu, "$1$1$1")
    .trim();
}

/** Lowercase, de-leet, drop punctuation, collapse repeated letters → comparable skeleton. */
export function skeleton(word: string): string {
  let out = "";
  for (const ch of word.toLowerCase()) {
    const c = LEET[ch] ?? ch;
    if (/[\p{L}\p{M}]/u.test(c)) out += c;
  }
  return out.replace(/(.)\1+/gu, "$1");
}

const STEM_SKELETONS = STEMS.map(skeleton);
const EXACT_SKELETONS = new Set(EXACT.map(skeleton));

function matchKind(sk: string, blocked: string[]): ModerationFlag | null {
  if (!sk) return null;
  if (blocked.some((b) => b && sk.includes(b))) return "blocked_word";
  if (EXACT_SKELETONS.has(sk)) return "profanity";
  if (STEM_SKELETONS.some((s) => sk.includes(s))) return "profanity";
  return null;
}

function mask(word: string): string {
  const chars = [...word];
  return chars[0] + "*".repeat(Math.max(chars.length - 1, 2));
}

function filterText(input: string, rules: ModerationRules, flags: Set<ModerationFlag>): string {
  let text = normalizeText(input);

  if (rules.stripLinks) {
    text = text.replace(URL_RE, () => {
      flags.add("link");
      return "[link removed]";
    });
    text = text.replace(PHONE_RE, () => {
      flags.add("phone");
      return "[number removed]";
    });
  }

  const blocked = rules.blockedWords.map(skeleton).filter(Boolean);
  const words = text.split(" ");
  const out = [...words];

  // 1) word by word
  words.forEach((w, i) => {
    const kind = matchKind(skeleton(w), blocked);
    if (!kind) return;
    if (kind === "profanity" && !rules.profanityFilter) return;
    flags.add(kind);
    out[i] = mask(w);
  });

  // 2) runs of single characters: "f u c k", "m.c"
  let i = 0;
  while (i < words.length) {
    if (skeleton(words[i]!).length !== 1) { i++; continue; }
    let j = i;
    while (j < words.length && skeleton(words[j]!).length === 1) j++;
    if (j - i >= 2) {
      const joined = skeleton(words.slice(i, j).join(""));
      const kind = matchKind(joined, blocked);
      if (kind && (kind !== "profanity" || rules.profanityFilter)) {
        flags.add(kind);
        for (let k = i; k < j; k++) out[k] = "*";
      }
    }
    i = j;
  }

  return out.join(" ");
}

export function moderate(input: { name: string; message: string }, rules: ModerationRules): ModerationResult {
  const flags = new Set<ModerationFlag>();
  const name = filterText(input.name, rules, flags).slice(0, 40);
  const message = filterText(input.message, rules, flags);
  return { name, message, flags: [...flags] };
}

/** Flags that mean "a human should look at this" (links/phones are already stripped, so they don't). */
export function needsReview(flags: readonly string[]): boolean {
  return flags.includes("profanity") || flags.includes("blocked_word");
}
