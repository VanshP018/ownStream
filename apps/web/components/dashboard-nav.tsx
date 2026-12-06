"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { IconExternal } from "./icons";
import { Logo } from "./logo";
import { Backdrop } from "./shell";

/** Dashboard header: logo, segmented pill nav (same as the public site), tip-page link and log out. */
export function DashboardNav({ handle, tipUrl }: { handle: string; tipUrl: string }) {
  const path = usePathname();
  const router = useRouter();
  const links = [
    { href: "/dashboard", label: "Live" },
    { href: "/dashboard/settings", label: "Settings" },
  ];
  return (
    <>
      <Backdrop tone="ember" />
      <header className="sticky top-0 z-50 border-b border-line bg-bg/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:gap-4">
          <Logo href="/dashboard" />
          <nav aria-label="Dashboard" className="ml-1 flex items-center rounded-full border border-line bg-white/[0.03] p-1 text-sm sm:ml-4">
            {links.map((l) => {
              const active = path === l.href;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-full px-3.5 py-1.5 transition sm:px-4 ${active ? "bg-white/[0.09] text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]" : "text-muted hover:text-ink"}`}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <a
              href={tipUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-2 rounded-full border border-line bg-white/[0.03] py-1.5 pr-3 pl-2.5 font-mono text-xs text-muted transition hover:border-line-strong hover:text-ink sm:flex"
            >
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-brand" />@{handle}
              <IconExternal className="h-3.5 w-3.5" />
            </a>
            <button
              className="rounded-full px-3 py-1.5 text-sm text-muted transition hover:bg-white/[0.05] hover:text-ink"
              onClick={async () => {
                await api("POST", "/api/auth/logout");
                router.push("/login");
              }}
            >
              Log out
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
