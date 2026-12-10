import Link from "next/link";
import { Logo } from "./logo";

/** Public header: logo, plain section links, a quiet sign-in link and one solid call to action. */
export function SiteNav() {
  const links = [
    { href: "/#features", label: "Features" },
    { href: "/#how", label: "How it works" },
    { href: "/#pricing", label: "Pricing" },
    { href: "/#faq", label: "FAQ" },
  ];
  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[color-mix(in_oklab,var(--color-bg)_72%,transparent)] backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto grid h-16 max-w-[90rem] grid-cols-[1fr_auto] items-center gap-4 px-4 sm:px-8 md:grid-cols-[1fr_auto_1fr] lg:px-12">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-8 text-sm text-muted md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="transition-colors hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center justify-self-end gap-1.5">
          <Link href="/login" className="hidden rounded-full px-3 py-2 text-sm text-muted transition-colors hover:text-ink sm:block">
            Sign in
          </Link>
          <Link
            href="/login"
            className="btn-grad rounded-full px-4 py-2 text-sm font-semibold"
          >
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
