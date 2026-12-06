"use client";

import { useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import { GlowCard } from "./glow-card";

type Variant = "primary" | "ghost" | "danger" | "ok" | "ember";

const variants: Record<Variant, string> = {
  // Light pill on a dark canvas: the main call to action.
  primary: "bg-ink text-black hover:bg-white shadow-[0_8px_30px_-8px_rgb(255_255_255/0.35)] btn-sheen",
  ember:
    "bg-gradient-to-b from-brand-2 to-brand text-black hover:brightness-110 shadow-[0_10px_30px_-10px_rgb(255_122_61/0.7)] btn-sheen",
  ghost: "bg-white/[0.04] text-ink border border-line-strong hover:bg-white/[0.08] hover:border-white/25",
  danger: "bg-red-500/15 text-red-200 border border-red-400/25 hover:bg-red-500/25",
  ok: "bg-ok/15 text-ok border border-ok/30 hover:bg-ok/25",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 ${variants[variant]} ${className}`}
    />
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-2xl border border-line bg-white/[0.03] px-4 py-3 text-ink transition outline-none placeholder:text-faint focus:border-white/30 focus:bg-white/[0.05] focus:ring-4 focus:ring-white/[0.04] ${props.className ?? ""}`}
    />
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm text-ink/90">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Card({
  title,
  subtitle,
  action,
  children,
  className = "",
  icon,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <GlowCard tilt={false} as="section" className={`glass rounded-[1.5rem] p-5 sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-5 flex items-start justify-between gap-3">
          {title && (
            <div className="flex min-w-0 items-center gap-3">
              {icon && <span className="icon-tile h-9 w-9 shrink-0 rounded-[0.7rem] text-ink">{icon}</span>}
              <div className="min-w-0">
                <h2 className="text-[15px] font-medium tracking-tight text-ink">{title}</h2>
                {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
              </div>
            </div>
          )}
          {action}
        </div>
      )}
      {children}
    </GlowCard>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-1.5">
      <span className="text-sm text-ink/90">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full border transition ${checked ? "border-brand/50 bg-brand/80" : "border-line-strong bg-white/[0.06]"}`}
      >
        <span
          className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow transition-all duration-300 ${checked ? "left-[22px]" : "left-[3px]"}`}
        />
      </button>
    </label>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <p className="rounded-2xl border border-red-400/20 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">{children}</p>;
}

export function CopyField({ value, secret = false }: { value: string; secret?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState(!secret);
  return (
    <div className="flex items-center gap-2">
      <code
        className={`min-w-0 flex-1 truncate rounded-xl border border-line bg-black/40 px-3 py-2.5 font-mono text-xs text-muted transition ${revealed ? "" : "select-none blur-[5px]"}`}
      >
        {value}
      </code>
      {secret && (
        <Button variant="ghost" className="px-3.5 py-2 text-xs" onClick={() => setRevealed((r) => !r)} type="button">
          {revealed ? "Hide" : "Show"}
        </Button>
      )}
      <Button
        variant="ghost"
        className="px-3.5 py-2 text-xs"
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? "Copied ✓" : "Copy"}
      </Button>
    </div>
  );
}

/** Small round arrow used inside pill CTAs. */
export function ArrowBubble({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={`grid h-7 w-7 place-items-center rounded-full transition-transform duration-300 group-hover:translate-x-0.5 ${dark ? "bg-black text-white" : "bg-white text-black"}`}
    >
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
