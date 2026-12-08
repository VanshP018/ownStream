import type { ReactNode } from "react";
import { Footer } from "./footer";
import { GlowCard } from "./glow-card";
import { Logo } from "./logo";

/** Ambient background: soft light pools + grain, fixed behind the page. */
export function Backdrop({ tone = "neutral" }: { tone?: "neutral" | "ember" }) {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="aurora opacity-70"
        style={{
          background:
            tone === "ember"
              ? "radial-gradient(30% 35% at 20% 10%, rgb(255 122 61 / 0.14), transparent 70%), radial-gradient(35% 40% at 85% 90%, rgb(99 102 241 / 0.12), transparent 70%)"
              : "radial-gradient(30% 35% at 15% 0%, rgb(255 255 255 / 0.07), transparent 70%), radial-gradient(30% 40% at 90% 100%, rgb(255 122 61 / 0.08), transparent 70%)",
        }}
      />
    </div>
  );
}

/** Centered glass card used by login, onboarding, checkout, status and error pages. */
export function CenteredShell({
  children,
  width = "max-w-md",
  footer = true,
  tone = "neutral",
  glow = false,
}: {
  children: ReactNode;
  width?: string;
  footer?: boolean;
  tone?: "neutral" | "ember";
  /** Orange orbiting border + cursor glow, same as the landing page's FAQ cards. */
  glow?: boolean;
}) {
  const card = `glass grain relative w-full ${width} rounded-[var(--radius-panel)] p-7 sm:p-9`;
  return (
    <>
      <Backdrop tone={tone} />
      <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
        <div className="mb-8">
          <Logo />
        </div>
        {glow ? (
          <GlowCard tilt={false} className={card}>
            {children}
          </GlowCard>
        ) : (
          <div className={card}>{children}</div>
        )}
        {footer && <Footer compact />}
      </main>
    </>
  );
}

/** Big status icon in a glowing ring. */
export function StatusOrb({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "ok" | "warn" | "bad" }) {
  const ring = {
    neutral: "from-white/20 to-white/0 shadow-[0_0_60px_-10px_rgb(255_255_255/0.25)]",
    ok: "from-ok/40 to-ok/0 shadow-[0_0_70px_-10px_rgb(74_222_128/0.5)]",
    warn: "from-warn/40 to-warn/0 shadow-[0_0_70px_-10px_rgb(245_181_68/0.45)]",
    bad: "from-red-400/40 to-red-400/0 shadow-[0_0_70px_-10px_rgb(248_113_113/0.45)]",
  }[tone];
  return (
    <div className={`mx-auto grid h-20 w-20 place-items-center rounded-full bg-gradient-to-b p-px ${ring}`}>
      <div className="grid h-full w-full place-items-center rounded-full bg-panel text-3xl">{children}</div>
    </div>
  );
}
