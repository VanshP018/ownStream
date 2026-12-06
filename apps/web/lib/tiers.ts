/** Super Chat-style colour tiers by amount (₹), shared by the OBS overlay and the landing demo. */
export function tier(amountMinor: number) {
  const r = amountMinor / 100;
  if (r >= 2000) return { from: "#ff3b30", to: "#b3120c", glow: "rgb(255 59 48 / 0.55)" };
  if (r >= 1000) return { from: "#ff2d78", to: "#a3124f", glow: "rgb(255 45 120 / 0.5)" };
  if (r >= 500) return { from: "#ff8a1f", to: "#d9480f", glow: "rgb(255 138 31 / 0.45)" };
  if (r >= 200) return { from: "#ffd23f", to: "#f59f00", glow: "rgb(255 210 63 / 0.4)" };
  if (r >= 100) return { from: "#2ee6b8", to: "#0ca678", glow: "rgb(46 230 184 / 0.35)" };
  return { from: "#4dabf7", to: "#1864ab", glow: "rgb(77 171 247 / 0.35)" };
}
