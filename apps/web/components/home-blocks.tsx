import { LogoMark } from "./logo";
import { onColor, STREAM_APPS, STREAM_PLATFORMS } from "./brand-logos";
import { PAY_APPS } from "./pay-logos";

/** Platform logos + names in one muted grey, scrolling sideways (like a "trusted by" strip). */
export function PlatformStrip() {
  const items = [...STREAM_PLATFORMS, ...STREAM_PLATFORMS];
  return (
    <div className="mask-fade-x overflow-hidden">
      <div className="marquee items-center">
        {items.map((p, k) => (
          <span
            key={k}
            aria-hidden={k >= STREAM_PLATFORMS.length}
            className="mr-11 flex shrink-0 items-center gap-3 text-white/35 sm:mr-[4.5rem] sm:gap-4"
          >
            <svg viewBox="0 0 24 24" className="h-9 w-9 sm:h-[3.25rem] sm:w-[3.25rem]" role="img" aria-label={p.name}>
              <path d={p.path} fill="currentColor" />
            </svg>
            {/* X's logo is its name, so don't repeat it */}
            {p.name.length > 1 && <span className="text-[1.65rem] leading-none font-bold tracking-[-0.03em] sm:text-[2.5rem]">{p.name}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}



/**
 * "How it works" diagram: UPI apps on the left flow into ownStream, which feeds the streaming apps on the
 * right. Curves are drawn in one SVG (scales with width); dashes move along them to show the flow.
 */
export function FlowDiagram() {
  const W = 1000;
  const H = 500;
  const cx = W / 2;
  const cy = H / 2;
  // Payment apps in a staggered 2-column grid on the left; streaming apps stacked on the right.
  // 12 payment apps in a staggered 3 × 4 grid (alternate rows shift right, like a honeycomb).
  const left = PAY_APPS.map((app, i) => {
    const row = Math.floor(i / 3);
    const col = i % 3;
    return { app, name: app.name, x: 90 + col * 115 + (row % 2) * 55, y: 70 + row * 120 + (col % 2) * 18, r: 27 };
  });
  const right = STREAM_APPS.map((app, i) => ({ app, name: app.name, x: 860, y: 90 + i * 130, r: 34 }));
  const CR = 70; // centre circle radius
  const inPath = (n: (typeof left)[number]) =>
    `M${n.x + n.r} ${n.y} C ${n.x + 170} ${n.y}, ${cx - 170} ${cy}, ${cx - CR} ${cy}`;
  const outPath = (n: (typeof right)[number]) =>
    `M${cx + CR} ${cy} C ${cx + 170} ${cy}, ${n.x - 200} ${n.y}, ${n.x - n.r} ${n.y}`;

  return (
    <div className="relative mx-auto w-full max-w-[820px]">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="UPI apps send payments to ownStream, which shows alerts in OBS Studio, Streamlabs and XSplit">
        {/* connecting curves */}
        {left.map((n) => (
          <path key={n.name} d={inPath(n)} fill="none" stroke="rgb(255 255 255 / 0.16)" strokeWidth="1.5" />
        ))}
        {right.map((n) => (
          <path key={n.name} d={outPath(n)} fill="none" stroke="rgb(255 122 61 / 0.35)" strokeWidth="1.5" />
        ))}

        {/* dots travelling along the curves: payments in, alerts out */}
        {left.map((n, i) => (
          <circle key={n.name} r="3.5" fill="rgb(255 255 255 / 0.85)" className="flow-dot">
            <animateMotion dur="3.2s" begin={`${((i * 0.53) % 3.2).toFixed(2)}s`} repeatCount="indefinite" path={inPath(n)} />
          </circle>
        ))}
        {right.map((n, i) => (
          <circle key={n.name} r="3.5" fill="var(--color-brand)" className="flow-dot">
            <animateMotion dur="2.4s" begin={`${(1.4 + i * 0.5).toFixed(2)}s`} repeatCount="indefinite" path={outPath(n)} />
          </circle>
        ))}

        {/* centre: soft ripples spreading out, a halo, then the disc */}
        {[0, 1.8].map((d) => (
          <circle
            key={d}
            cx={cx}
            cy={cy}
            r={CR}
            fill="none"
            stroke="rgb(255 122 61 / 0.35)"
            strokeWidth="1.25"
            className="ripple"
            style={{ animationDelay: `${d}s` }}
          />
        ))}
        <circle cx={cx} cy={cy} r={CR + 18} fill="rgb(255 255 255 / 0.03)" stroke="rgb(255 255 255 / 0.06)" />
        <circle cx={cx} cy={cy} r={CR} fill="var(--color-panel)" stroke="rgb(255 122 61 / 0.55)" strokeWidth="1.5" />

        {/* payment apps, each in a faint halo */}
        {left.map((n, i) => (
          <g key={n.name}>
            <title>{n.name}</title>
            <circle cx={n.x} cy={n.y} r={n.r + 10} fill="rgb(255 255 255 / 0.03)" />
            <circle cx={n.x} cy={n.y} r={n.r} fill="none" stroke="rgb(255 255 255 / 0.35)" className="ripple-sm" style={{ animationDelay: `${((i * 0.73) % 3.2).toFixed(2)}s` }} />
            <circle cx={n.x} cy={n.y} r={n.r} fill="#fff" />
            {"path" in n.app ? (
              <svg x={n.x - 15} y={n.y - 15} width="30" height="30" viewBox="0 0 24 24" aria-hidden>
                <path d={n.app.path} fill={n.app.color} />
              </svg>
            ) : (
              <image href={n.app.src} x={n.x - 20} y={n.y - 10} width="40" height="20" preserveAspectRatio="xMidYMid meet" />
            )}
          </g>
        ))}

        {/* streaming apps */}
        {right.map((n, i) => (
          <g key={n.name}>
            <title>{n.name}</title>
            <circle cx={n.x} cy={n.y} r={n.r + 12} fill="rgb(255 255 255 / 0.03)" />
            <circle cx={n.x} cy={n.y} r={n.r} fill="none" stroke="rgb(255 122 61 / 0.45)" className="ripple-sm" style={{ animationDelay: `${(0.9 + i * 1.1).toFixed(2)}s` }} />
            <circle cx={n.x} cy={n.y} r={n.r} fill={n.app.color} />
            <svg x={n.x - 18} y={n.y - 18} width="36" height="36" viewBox="0 0 24 24" aria-hidden>
              <path d={n.app.path} fill={onColor(n.app.color)} />
            </svg>
          </g>
        ))}
      </svg>
      {/* ownStream mark on top of the centre circle (an HTML element, so it uses the real logo) */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <LogoMark className="h-[clamp(26px,4.4vw,48px)] w-[clamp(26px,4.4vw,48px)]" />
      </div>
    </div>
  );
}
