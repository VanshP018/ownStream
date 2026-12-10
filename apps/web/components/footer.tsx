import Link from "next/link";
import { Logo } from "./logo";
import { GlowCard } from "./glow-card";

export function Footer({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <footer className="mx-auto flex max-w-3xl flex-wrap justify-center gap-x-5 gap-y-2 px-6 py-8 text-xs text-faint">
        <Link href="/terms" className="hover:text-ink">Terms</Link>
        <Link href="/privacy" className="hover:text-ink">Privacy</Link>
        <Link href="/refunds" className="hover:text-ink">Refunds &amp; Cancellation</Link>
        <Link href="/contact" className="hover:text-ink">Contact</Link>
      </footer>
    );
  }
  const col = (title: string, items: [string, string][]) => (
    <div>
      <p className="mb-4 text-xs font-medium tracking-[0.14em] text-faint uppercase">{title}</p>
      <ul className="space-y-3 text-sm text-muted">
        {items.map(([href, label]) => (
          <li key={href}>
            <Link href={href} className="transition hover:text-ink">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <footer>
      <GlowCard tilt={false} className="card-fx--top relative w-full overflow-hidden border-t border-white/[0.08] bg-black">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 sm:px-12 sm:py-16 md:grid-cols-[1.4fr_1fr_1fr]">
          <div className="max-w-sm space-y-4">
            <Logo size="lg" />
            <p className="text-lg leading-relaxed text-muted">
              Super Chat for every platform. Viewers scan, pay with UPI, and their message lands on your stream.
            </p>
          </div>
          {col("Product", [
            ["/#features", "Features"],
            ["/#how", "How it works"],
            ["/login", "Creator login"],
            ["/dashboard", "Dashboard"],
          ])}
          {col("Legal", [
            ["/terms", "Terms of Service"],
            ["/privacy", "Privacy Policy"],
            ["/refunds", "Refunds & Cancellation"],
            ["/contact", "Contact us"],
          ])}
        </div>
        <div className="border-t border-line px-8 py-5 text-center text-xs text-faint sm:px-12">
          © {new Date().getFullYear()} ownStream · Payments processed by a licensed payment aggregator
        </div>
        {/* Giant watermark wordmark */}
        <div
          aria-hidden="true"
          className="pointer-events-none -mb-[0.22em] text-center text-[22vw] leading-none font-semibold tracking-[-0.06em] select-none md:text-[17rem]"
          style={{
            background: "linear-gradient(180deg, rgb(255 255 255 / 0.09), rgb(255 255 255 / 0))",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          ownStream
        </div>
      </GlowCard>
    </footer>
  );
}
