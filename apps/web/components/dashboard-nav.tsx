"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api";

export function DashboardNav({ handle, tipUrl }: { handle: string; tipUrl: string }) {
  const path = usePathname();
  const router = useRouter();
  const link = (href: string, label: string) => (
    <Link
      href={href}
      className={`rounded-lg px-3 py-1.5 text-sm font-medium ${path === href ? "bg-panel-2 text-ink" : "text-muted hover:text-ink"}`}
    >
      {label}
    </Link>
  );
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <span className="font-bold text-brand">OwnStream</span>
        <nav className="flex gap-1">
          {link("/dashboard", "Live")}
          {link("/dashboard/settings", "Settings")}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <a href={tipUrl} target="_blank" rel="noreferrer" className="text-muted hover:text-ink">
            @{handle} ↗
          </a>
          <button
            className="text-muted hover:text-ink"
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
  );
}
