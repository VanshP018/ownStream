import { MediaArt } from "../media";

const TIPS = [
  ["Rahul", "₹500", "GG! Keep it up 🔥", "gif-hype"],
  ["Priya", "₹402", "I can't stop laughing", "dead"],
  ["Karan", "₹425", "That clutch was insane", "sheesh"],
  ["Vikram", "₹572", "Such skill, very aim", "shiba"],
  ["Divya", "₹521", "Clap clap clap", "gif-clap"],
  ["Aman", "₹2,000", "Big W stream today 🏆", "gif-vibe"],
  ["Sneha", "₹250", "First tip ever!", "kiss"],
  ["Arjun", "₹1,000", "Play the horror game next", "gif-omg"],
] as const;

function Row({ items, reverse = false }: { items: readonly (readonly [string, string, string, string])[]; reverse?: boolean }) {
  const loop = [...items, ...items];
  return (
    <div className="mask-fade-x overflow-hidden">
      <ul className="marquee items-center py-1.5" style={{ animationDuration: "55s", animationDirection: reverse ? "reverse" : "normal" }}>
        {loop.map(([name, amount, msg, art], k) => (
          <li
            key={k}
            aria-hidden={k >= items.length}
            className="card-site mr-4 flex shrink-0 items-center gap-3 rounded-full py-2 pr-6 pl-2"
          >
            <MediaArt id={art} className="h-11 w-11 shrink-0 overflow-hidden rounded-full" />
            <span className="leading-tight">
              <span className="block text-[15px] font-medium text-ink">
                {name} <span className="grad-text">tipped {amount}</span>
              </span>
              <span className="block text-[13px] text-muted">&ldquo;{msg}&rdquo;</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Two rows of real-looking tip alerts gliding in opposite directions. */
export function TipBelt() {
  return (
    <div className="space-y-3">
      <Row items={TIPS.slice(0, 4).concat(TIPS.slice(4))} />
      <Row items={TIPS.slice(4).concat(TIPS.slice(0, 4))} reverse />
    </div>
  );
}
