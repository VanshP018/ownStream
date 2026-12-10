import Link from "next/link";
import { useId } from "react";

/**
 * ownStream mark: a play button sending out a signal, cut out of a softly lit squircle that runs from
 * peach to periwinkle (the site's two lights), with a glassy highlight along the top.
 */
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  // Unique per instance: with fixed ids, a hidden copy (e.g. a desktop-only sidebar) would own the
  // gradients and every other copy on the page would render blank.
  const id = `os-mark-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-f`} x1="2" y1="1" x2="30" y2="31" gradientUnits="userSpaceOnUse">
          <stop stopColor="#feeae1" />
          <stop offset=".45" stopColor="#ffb4a2" />
          <stop offset="1" stopColor="#9fb2ec" />
        </linearGradient>
        <linearGradient id={`${id}-h`} x1="16" y1="0" x2="16" y2="16" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9.5" fill={`url(#${id}-f)`} />
      <rect x=".5" y=".5" width="31" height="31" rx="9" fill="none" stroke={`url(#${id}-h)`} />
      <path d="M10 11.2v9.6c0 .9 1 1.5 1.8 1l7.4-4.8c.7-.5.7-1.5 0-2l-7.4-4.8c-.8-.5-1.8.1-1.8 1Z" fill="#0a0a0b" />
      <path d="M22.3 11.3a6.6 6.6 0 0 1 0 9.4" fill="none" stroke="#0a0a0b" strokeWidth="2.2" strokeLinecap="round" />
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
    <Link href={href} className="group inline-flex items-center gap-2.5" aria-label="ownStream home">
      <LogoMark className={`${mark} transition-transform duration-500 group-hover:scale-105`} />
      <span className={`${text} font-medium tracking-[-0.03em] text-ink ${textClassName}`}>ownStream</span>
    </Link>
  );
}
