import Link from "next/link";
import type { ReactNode } from "react";
import { Footer } from "./footer";
import { GlowCard } from "./glow-card";
import { Logo } from "./logo";
import { PAY_APPS, PayLogo } from "./pay-logos";

/** Layout for sign-in and onboarding: the glowing form card, centred, with the UPI apps viewers pay with below it. */
export function AuthShell({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "ember" }) {
  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="auth-grid absolute inset-0" />
        <div
          className="absolute inset-0"
          style={{
            background:
              tone === "ember"
                ? "radial-gradient(40% 45% at 25% 20%, rgb(255 122 61 / 0.13), transparent 70%), radial-gradient(35% 40% at 85% 85%, rgb(255 196 107 / 0.06), transparent 70%)"
                : "radial-gradient(40% 45% at 25% 15%, rgb(255 255 255 / 0.06), transparent 70%), radial-gradient(40% 45% at 80% 70%, rgb(255 122 61 / 0.10), transparent 70%)",
          }}
        />
      </div>

      <div className="flex min-h-dvh flex-col">
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 pt-6 sm:px-8">
          <Logo />
          <Link href="/" className="group inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-ink">
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 transition group-hover:-translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M13 8H3m4-4L3 8l4 4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back to site
          </Link>
        </header>

        <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center px-4 py-12">
          <GlowCard tilt={false} className="glass grain relative w-full rounded-[var(--radius-panel)] p-7 sm:p-9">
            {children}
          </GlowCard>
          <div className="mt-7 flex flex-col items-center gap-3 text-center">
            <div className="flex -space-x-1.5">
              {PAY_APPS.slice(0, 6).map((app) => (
                <span key={app.name} className="grid h-9 w-9 place-items-center rounded-full bg-white ring-[3px] ring-bg">
                  <PayLogo app={app} />
                </span>
              ))}
            </div>
            <p className="text-sm text-muted">Viewers pay with any UPI app, no signup needed.</p>
          </div>
        </main>

        <Footer compact />
      </div>
    </>
  );
}
