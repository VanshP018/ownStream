/**
 * Built-in stickers and GIFs a viewer can attach to a tip. The catalog is fixed and hosted by ownStream
 * (artwork lives in apps/web/components/media.tsx), so nothing a viewer picks can be inappropriate and
 * nothing needs an external API key. The server only accepts ids from this list.
 */
export type MediaKind = "sticker" | "gif";
export interface MediaItem {
  id: string;
  kind: MediaKind;
  /** Short name for pickers and screen readers. */
  label: string;
}

export const MEDIA: readonly MediaItem[] = [
  // Stickers (still)
  { id: "kiss", kind: "sticker", label: "Muah" },
  { id: "shiba", kind: "sticker", label: "Much wow" },
  { id: "sheesh", kind: "sticker", label: "Sheesh" },
  { id: "dead", kind: "sticker", label: "I'm dead" },
  { id: "crown", kind: "sticker", label: "W" },
  { id: "gg", kind: "sticker", label: "GG" },
  { id: "fire", kind: "sticker", label: "Lit" },
  { id: "heart", kind: "sticker", label: "Love you" },
  { id: "clown", kind: "sticker", label: "Clown" },
  { id: "rocket", kind: "sticker", label: "To the moon" },
  { id: "lol", kind: "sticker", label: "LMAO" },
  { id: "sus", kind: "sticker", label: "Sus" },
  // GIFs (animated)
  { id: "gif-hype", kind: "gif", label: "Hype" },
  { id: "gif-clap", kind: "gif", label: "Clap clap" },
  { id: "gif-vibe", kind: "gif", label: "Vibing" },
  { id: "gif-omg", kind: "gif", label: "OMG" },
  { id: "gif-bruh", kind: "gif", label: "Bruh" },
  { id: "gif-ily", kind: "gif", label: "ILY" },
  { id: "gif-onfire", kind: "gif", label: "On fire" },
  { id: "gif-mwah", kind: "gif", label: "Mwah" },
];

const BY_ID = new Map(MEDIA.map((m) => [m.id, m]));
export const mediaById = (id: string | null | undefined): MediaItem | undefined => (id ? BY_ID.get(id) : undefined);
export const isMediaId = (id: string): boolean => BY_ID.has(id);
