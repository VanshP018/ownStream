"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatMoney, toMinor } from "@ownstream/shared";
import { api } from "@/lib/api";
import { Button, ErrorText, Input } from "@/components/ui";

export interface TipPageConfig {
  handle: string;
  displayName: string;
  bio: string;
  minAmountMinor: number;
  presetAmountsMinor: number[];
  currency: "INR";
  messageMaxLen: number;
  allowAnonymous: boolean;
  acceptingTips: boolean;
  turnstileSiteKey: string | null;
}

type Checkout =
  | { kind: "redirect"; url: string }
  | {
      kind: "razorpay";
      keyId: string;
      orderId: string;
      amountMinor: number;
      currency: string;
      name: string;
      description: string;
      prefill: { name?: string; email?: string };
    };

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      reset: (id?: string) => void;
    };
  }
}

function loadScript(src: string, ready: () => boolean): Promise<void> {
  if (ready()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load a required script. Check your connection."));
    document.head.appendChild(s);
  });
}

/** Cloudflare Turnstile (usually invisible). Calls onToken with a fresh single-use token. */
function useTurnstile(siteKey: string | null, el: React.RefObject<HTMLDivElement | null>, onToken: (t: string) => void) {
  const widgetId = useRef<string | null>(null);
  useEffect(() => {
    if (!siteKey || !el.current) return;
    let cancelled = false;
    loadScript("https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit", () => !!window.turnstile)
      .then(() => {
        if (cancelled || !el.current || !window.turnstile || widgetId.current) return;
        widgetId.current = window.turnstile.render(el.current, {
          sitekey: siteKey,
          theme: "dark",
          size: "flexible",
          callback: onToken,
          "expired-callback": () => onToken(""),
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteKey]);
  return () => {
    if (widgetId.current) window.turnstile?.reset(widgetId.current);
  };
}

function loadRazorpay(): Promise<void> {
  return loadScript("https://checkout.razorpay.com/v1/checkout.js", () => !!window.Razorpay);
}

export function TipForm({ handle, config, source }: { handle: string; config: TipPageConfig; source?: string }) {
  const router = useRouter();
  const presets = config.presetAmountsMinor;
  const [amountMinor, setAmountMinor] = useState<number | null>(presets[1] ?? presets[0] ?? null);
  const [custom, setCustom] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [humanToken, setHumanToken] = useState("");
  const turnstileEl = useRef<HTMLDivElement>(null);
  const resetTurnstile = useTurnstile(config.turnstileSiteKey, turnstileEl, setHumanToken);
  const needsHuman = !!config.turnstileSiteKey;

  const effective = custom ? toMinor(custom) : amountMinor;
  const tooLow = effective !== null && effective < config.minAmountMinor;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!effective || tooLow) return setError(`Minimum is ${formatMoney(config.minAmountMinor)}`);
    if (!config.allowAnonymous && !name.trim()) return setError("Please enter your name");
    setBusy(true);
    try {
      const { tipId, checkout } = await api<{ tipId: string; checkout: Checkout }>("POST", `/api/c/${handle}/tips`, {
        amountMinor: effective,
        name,
        message,
        email,
        ...(source ? { source } : {}),
        ...(needsHuman ? { turnstileToken: humanToken } : {}),
      });

      if (checkout.kind === "redirect") {
        window.location.href = checkout.url;
        return;
      }
      await loadRazorpay();
      const rzp = new window.Razorpay!({
        key: checkout.keyId,
        order_id: checkout.orderId,
        amount: checkout.amountMinor,
        currency: checkout.currency,
        name: checkout.name,
        description: checkout.description,
        prefill: checkout.prefill,
        theme: { color: "#ff4d6d" },
        // The client callback is NOT trusted: the status page waits for the server-verified webhook.
        handler: () => router.push(`/tip/${tipId}`),
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
      // Turnstile tokens are single-use: get a fresh one for the next attempt.
      setHumanToken("");
      resetTurnstile();
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-2xl border border-line bg-panel p-5">
      <div>
        <p className="mb-2 text-sm font-medium">Amount</p>
        <div className="grid grid-cols-3 gap-2">
          {presets.map((p) => (
            <button
              type="button"
              key={p}
              onClick={() => {
                setAmountMinor(p);
                setCustom("");
              }}
              className={`rounded-xl border py-3 text-lg font-semibold transition ${
                !custom && amountMinor === p ? "border-brand bg-brand/15 text-white" : "border-line bg-panel-2 hover:border-muted"
              }`}
            >
              {formatMoney(p)}
            </button>
          ))}
          <div className="relative col-span-3">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted">₹</span>
            <Input
              inputMode="decimal"
              placeholder="Custom amount"
              value={custom}
              onChange={(e) => setCustom(e.target.value.replace(/[^\d.]/g, ""))}
              className="pl-7"
              aria-label="Custom amount in rupees"
            />
          </div>
        </div>
        {tooLow && <p className="mt-1.5 text-xs text-warn">Minimum is {formatMoney(config.minAmountMinor)}</p>}
      </div>

      <Input
        placeholder={config.allowAnonymous ? "Your name (optional)" : "Your name"}
        maxLength={40}
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label="Your name"
      />

      {config.messageMaxLen > 0 && (
        <div>
          <textarea
            placeholder="Say something to the stream…"
            maxLength={config.messageMaxLen}
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            aria-label="Message"
            className="w-full resize-none rounded-xl border border-line bg-panel-2 px-3.5 py-2.5 outline-none placeholder:text-muted/60 focus:border-brand"
          />
          <p className="text-right text-xs text-muted">
            {message.length}/{config.messageMaxLen}
          </p>
        </div>
      )}

      <Input
        type="email"
        placeholder="Email for receipt (optional)"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        aria-label="Email for receipt"
      />

      {/* Live preview of how it'll look on stream */}
      <div className="rounded-xl border border-dashed border-line p-3">
        <p className="mb-1 text-[11px] tracking-wider text-muted uppercase">Preview on stream</p>
        <p className="font-semibold">
          {name.trim() || "Anonymous"} <span className="text-brand-2">{effective && !tooLow ? formatMoney(effective) : "₹—"}</span>
        </p>
        <p className="text-sm break-words text-muted">{message || "Your message will appear here"}</p>
      </div>

      {needsHuman && <div ref={turnstileEl} className="min-h-[65px]" />}
      <ErrorText>{error}</ErrorText>
      <Button type="submit" disabled={busy || !effective || tooLow || (needsHuman && !humanToken)} className="w-full py-3.5 text-base">
        {busy ? "Opening payment…" : needsHuman && !humanToken ? "Checking you're human…" : `Pay ${effective && !tooLow ? formatMoney(effective) : ""}`}
      </Button>
      <p className="text-center text-xs text-muted">UPI · Cards · Netbanking</p>
    </form>
  );
}
