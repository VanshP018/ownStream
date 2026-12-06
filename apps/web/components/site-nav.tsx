import Link from "next/link";
import { Logo } from "./logo";

/** Public header: logo, segmented pill nav, account link. */
export function SiteNav() {
  const links = [
    { href: "/#features", label: "Features" },
    { href: "/#how", label: "How it works" },
    { href: "/#compare", label: "Compare" },
    { href: "/#faq", label: "FAQ" },
  ];
  return (
    <header className="sticky top-0 z-50 border-b border-transparent bg-bg/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
        <Logo />
        <nav
          aria-label="Main"
          className="mx-auto hidden items-center rounded-full border border-line bg-white/[0.03] p-1 text-sm text-muted md:flex"
        >
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-full px-4 py-1.5 transition hover:bg-white/[0.06] hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <Link href="/login" className="hidden rounded-full px-4 py-2 text-sm text-muted transition hover:text-ink sm:block">
            Sign in
          </Link>
          <Link
            href="/login"
            className="btn-sheen rounded-full bg-ink px-4 py-2 text-sm font-medium text-black transition hover:bg-white"
          >
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
