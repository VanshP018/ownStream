import Link from "next/link";
import { useId } from "react";

/**
 * ownStream mark: a chat bubble (the supporter's message) wrapped around a play button
 * (the stream). Monochrome with a small ember "live" dot.
 */
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  // Unique per instance: with a fixed id, a hidden copy (e.g. a desktop-only sidebar) would own the
  // gradient and every other copy on the page would render blank.
  const id = `os-mark-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="4" y1="3" x2="28" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" />
          <stop offset="1" stopColor="#9a9aa4" />
        </linearGradient>
      </defs>
      <path
        d="M16 3.5c6.9 0 12.5 5.6 12.5 12.5S22.9 28.5 16 28.5c-2.1 0-4.1-.5-5.8-1.4L4.2 28.6l1.6-5.6A12.4 12.4 0 0 1 3.5 16C3.5 9.1 9.1 3.5 16 3.5Z"
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M13.2 11.2v9.6c0 .8.9 1.3 1.6.9l7.6-4.8c.6-.4.6-1.3 0-1.7l-7.6-4.8c-.7-.5-1.6 0-1.6.8Z" fill={`url(#${id})`} />
      <circle cx="25.2" cy="6.8" r="2.6" fill="#ff7a3d" stroke="#060606" strokeWidth="1.4" />
    </svg>
  );
}

export function Logo({
  href = "/",
  size = "md",
  textClassName = "",
}: {
  href?: string;
  size?: "sm" | "md" | "lg";
  /** Extra classes for the wordmark, e.g. "hidden sm:inline" to show only the mark on phones. */
  textClassName?: string;
}) {
  const mark = size === "lg" ? "h-9 w-9" : size === "sm" ? "h-6 w-6" : "h-7 w-7";
  const text = size === "lg" ? "text-2xl" : size === "sm" ? "text-base" : "text-lg";
  return (
    <Link href={href} className="group inline-flex items-center gap-2" aria-label="ownStream home">
      <LogoMark className={`${mark} transition-transform duration-500 group-hover:rotate-[-8deg]`} />
      <span className={`${text} font-semibold tracking-tight ${textClassName}`}>
        <span className="text-muted">own</span>
        <span className="text-ink">Stream</span>
      </span>
    </Link>
  );
}
