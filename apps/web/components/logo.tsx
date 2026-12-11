import Link from "next/link";
import { useId } from "react";

/**
 * ownStream mark: a ring split down the middle with its right half slid down, so the "o" of own and the
 * "S" of Stream are the same shape. The two halves read as creator and audience, or a coin split
 * straight between two people with nothing in the middle. Drawn in the site's peach-to-periwinkle light.
 */
export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  // Unique per instance: with fixed ids, a hidden copy (e.g. a desktop-only sidebar) would own the
  // gradient and every other copy on the page would render blank.
  const id = `os-mark-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="6" y1="4" x2="26" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#feeae1" />
          <stop offset=".5" stopColor="#ffb4a2" />
          <stop offset="1" stopColor="#9fb2ec" />
        </linearGradient>
      </defs>
      <path d="M16 4a8 8 0 0 0 0 16" fill="none" stroke={`url(#${id})`} strokeWidth="5.2" />
      <path d="M16 12a8 8 0 0 1 0 16" fill="none" stroke={`url(#${id})`} strokeWidth="5.2" />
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
