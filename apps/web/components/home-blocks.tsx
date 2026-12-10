import { STREAM_PLATFORMS } from "./brand-logos";

/** Big platform logos in their real brand colours, gliding sideways on a belt with soft faded edges. */
export function PlatformStrip() {
  const items = [...STREAM_PLATFORMS, ...STREAM_PLATFORMS];
  return (
    <div className="mask-fade-x overflow-hidden">
      <ul className="marquee items-center">
        {items.map((p, k) => (
          <li key={k} aria-hidden={k >= STREAM_PLATFORMS.length} className="mr-11 flex shrink-0 items-center gap-3 sm:mr-[4.5rem] sm:gap-4">
            <svg viewBox="0 0 24 24" className="h-9 w-9 sm:h-[3.25rem] sm:w-[3.25rem]" role="img" aria-label={p.name}>
              <path d={p.path} fill={p.color === "#000000" ? "#f5f5f5" : p.color} />
            </svg>
            {/* X's logo is its name, so don't repeat it */}
            {p.name.length > 1 && (
              <span className="text-[1.65rem] leading-none font-bold tracking-[-0.03em] text-ink sm:text-[2.5rem]">{p.name}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
