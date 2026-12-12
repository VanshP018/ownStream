"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import type { Me } from "@/lib/me";
import { GUIDES } from "@/lib/guides";
import { IconChannels, IconClose, IconHome, IconLogout, IconMenu, IconPlug, IconSettings, IconWallet } from "./icons";
import { Logo } from "./logo";

const MAIN_NAV = [
  { href: "/dashboard", label: "Dashboard", icon: IconHome },
  { href: "/dashboard/payments", label: "Payments", icon: IconWallet },
  { href: "/dashboard/channels", label: "Channels", icon: IconChannels },
];
const BOTTOM_NAV = [{ href: "/dashboard/settings", label: "Settings", icon: IconSettings }];

/**
 * Dashboard frame: fixed left sidebar on desktop (logo, navigation, settings, then the account row at the
 * bottom). On smaller screens the same sidebar slides in as a drawer from one floating menu button.
 */
export function DashboardShell({ me, children }: { me: Me; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="theme-site theme-dash min-h-dvh">
      <DashBackground />

      <aside className="dash-type fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-white/[0.06] bg-[#0a0a0b]/70 backdrop-blur-xl lg:block">
        <Sidebar me={me} />
      </aside>

      <button
        aria-label="Open menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="card-site fixed top-3 left-3 z-40 grid h-10 w-10 place-items-center rounded-xl text-ink lg:hidden"
      >
        <IconMenu className="h-5 w-5" />
      </button>
      <div
        className={`fixed inset-0 z-50 bg-black/60 transition-opacity duration-300 lg:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={() => setOpen(false)}
        aria-hidden
      />
      <aside
        className={`dash-type fixed inset-y-0 left-0 z-50 w-[min(290px,85vw)] border-r border-white/[0.06] bg-[#0a0a0b] transition-transform duration-300 ease-out lg:hidden ${open ? "translate-x-0" : "-translate-x-full"}`}
        aria-hidden={!open}
        inert={!open}
      >
        <button
          aria-label="Close menu"
          onClick={() => setOpen(false)}
          className="absolute top-4 right-3 grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-white/[0.06] hover:text-ink"
        >
          <IconClose className="h-4 w-4" />
        </button>
        <Sidebar me={me} />
      </aside>

      <div className="dash-type relative lg:pl-64">{children}</div>
    </div>
  );
}

/** Soft peach and periwinkle light at the top of the page plus the site's film grain. */
function DashBackground() {
  return (
    <>
      <div aria-hidden className="dash-glow pointer-events-none fixed inset-0" />
      <div aria-hidden className="site-grain" />
    </>
  );
}

function NavLink({ href, label, icon: Icon }: { href: string; label: string; icon: (p: { className?: string }) => ReactNode }) {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${active ? "card-site text-ink" : "border border-transparent text-muted hover:bg-white/[0.03] hover:text-ink"}`}
    >
      <Icon className={`h-[18px] w-[18px] ${active ? "text-brand" : ""}`} />
      {label}
      {active && <span aria-hidden className="ml-auto h-1.5 w-1.5 rounded-full bg-brand shadow-[0_0_10px_var(--color-brand)]" />}
    </Link>
  );
}

/** Sidebar entry for one setup guide: plain, dimmed text indented under the "How to connect" heading. */
function GuideLink({ href, label }: { href: string; label: string }) {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`block rounded-lg py-1.5 pr-3 pl-[42px] text-sm transition ${active ? "text-brand" : "text-faint hover:text-muted"}`}
    >
      {label}
    </Link>
  );
}

function Sidebar({ me }: { me: Me }) {
  const router = useRouter();
  const path = usePathname();
  const name = me.creator.displayName || me.creator.handle || "";

  return (
    <div className="flex h-full flex-col p-3">
      <div className="px-3 pt-2 pb-6">
        <Logo href="/dashboard" />
      </div>

      <nav aria-label="Dashboard" className="flex flex-1 flex-col">
        <ul className="space-y-0.5">
          {MAIN_NAV.map((item) => (
            <li key={item.href}>
              <NavLink {...item} />
            </li>
          ))}
        </ul>

        {/* Setup guides, one per streaming app; the heading opens the overview (links + rotation). */}
        <Link
          href="/dashboard/connect"
          aria-current={path === "/dashboard/connect" ? "page" : undefined}
          className={`mt-6 flex items-center gap-3 rounded-xl border px-3 py-2 text-sm text-ink transition ${path === "/dashboard/connect" ? "card-site" : "border-transparent hover:bg-white/[0.03]"}`}
        >
          <IconPlug className="h-[18px] w-[18px]" />
          How to connect
        </Link>
        <ul className="mt-0.5 space-y-0.5">
          {GUIDES.map((g) => (
            <li key={g.slug}>
              <GuideLink href={`/dashboard/connect/${g.slug}`} label={g.navLabel} />
            </li>
          ))}
        </ul>
        <ul className="mt-auto space-y-0.5 pb-3">
          {BOTTOM_NAV.map((item) => (
            <li key={item.href}>
              <NavLink {...item} />
            </li>
          ))}
        </ul>
      </nav>

      {/* Account */}
      <div className="card-site flex items-center gap-3 rounded-2xl px-2.5 py-2.5">
        <span
          aria-hidden
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#feeae1,#ffb4a2_50%,#c0cef2)] text-sm font-semibold text-black"
        >
          {(name.trim()[0] ?? "?").toUpperCase()}
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm text-ink">{name}</p>
          <p className="truncate text-xs text-muted">@{me.creator.handle}</p>
        </div>
        <button
          aria-label="Log out"
          title="Log out"
          onClick={async () => {
            await api("POST", "/api/auth/logout");
            router.push("/login");
          }}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-white/[0.06] hover:text-ink"
        >
          <IconLogout className="h-[18px] w-[18px]" />
        </button>
      </div>
    </div>
  );
}

/** Full-page loading state shown while the creator profile loads. */
export function DashboardLoading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="theme-site theme-dash min-h-dvh">
      <DashBackground />
      <main className="relative grid min-h-dvh place-items-center">
        <span className="flex items-center gap-3 text-sm text-muted">
          <span className="h-2 w-2 animate-pulse rounded-full bg-brand" /> {label}
        </span>
      </main>
    </div>
  );
}

/** Simple page heading: title, optional one-line description, optional right-hand slot. */
export function PageHeader({ title, description, aside }: { title: string; description?: string; aside?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="title-sheen text-4xl font-light tracking-[-0.035em] sm:text-[2.75rem]">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-base text-muted">{description}</p>}
      </div>
      {aside && <div className="flex flex-wrap items-center gap-2">{aside}</div>}
    </div>
  );
}

/** Standard page container next to the sidebar. */
export function PageBody({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return <main className={`mx-auto ${narrow ? "max-w-3xl" : "max-w-5xl"} px-4 pt-20 pb-16 sm:px-6 lg:px-10 lg:pt-12`}>{children}</main>;
}
