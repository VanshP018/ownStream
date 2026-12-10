import Link from "next/link";
import type { ReactNode } from "react";
import { Footer } from "./footer";
import { GlowCard } from "./glow-card";
import { Logo } from "./logo";
import { PAY_APPS, PayLogo } from "./pay-logos";
import { ShaderBg } from "./landing/shader-bg";
import { SoundToggle } from "./landing/sound-toggle";

/** Layout for sign-in and onboarding, in the landing page's theme: soft animated light behind a dark glass
 *  card (with a peach light circling its edge), and the UPI apps viewers pay with below it. */
export function AuthShell({ children }: { children: ReactNode; tone?: "neutral" | "ember" }) {
  return (
    <div className="theme-site min-h-dvh">
      <div aria-hidden className="site-grain" />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0"
        style={{ maskImage: "linear-gradient(180deg, #000 40%, transparent 95%)", WebkitMaskImage: "linear-gradient(180deg, #000 40%, transparent 95%)" }}
      >
        <ShaderBg intensity={0.42} />
      </div>

      <div className="relative z-10 flex min-h-dvh flex-col">
        <header className="mx-auto flex w-full max-w-[90rem] items-center justify-between px-4 pt-5 sm:px-8 lg:px-12">
          <Logo />
          <Link href="/" className="group inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-ink">
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 transition group-hover:-translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M13 8H3m4-4L3 8l4 4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Back to site
          </Link>
        </header>

        <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center px-4 py-12">
          <GlowCard tilt={false} className="auth-card relative w-full rounded-[1.6rem] p-7 sm:p-9">
            {children}
          </GlowCard>
          <div className="mt-7 flex flex-col items-center gap-3 text-center">
            <div className="flex -space-x-1.5">
              {PAY_APPS.slice(0, 6).map((app) => (
                <span key={app.name} className="grid h-9 w-9 place-items-center rounded-full bg-white ring-[3px] ring-[#0a0a0b]">
                  <PayLogo app={app} />
                </span>
              ))}
            </div>
            <p className="text-sm text-muted">Viewers pay with any UPI app, no signup needed.</p>
          </div>
        </main>

        <Footer compact />
        <p className="-mt-5 pb-6 text-center text-[11px] text-faint/70">
          Music: &ldquo;Voxel Revolution&rdquo; by Kevin MacLeod (incompetech.com), CC BY 4.0
        </p>
      </div>
      <SoundToggle />
    </div>
  );
}
