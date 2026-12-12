"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  MEDIA,
  formatMoney,
  mediaById,
  toMinor,
  type MediaKind,
} from "@ownstream/shared";
import { api } from "@/lib/api";
import { Button, ErrorText, Input } from "@/components/ui";
import { tier } from "@/lib/tiers";
import { MediaArt } from "@/components/media";

export interface TipPageConfig {
  handle: string;
  displayName: string;
  bio: string;
  minAmountMinor: number;
  presetAmountsMinor: number[];
  currency: "INR";
  messageMaxLen: number;
  allowAnonymous: boolean;
  mediaEnabled: boolean;
  mediaMinAmountMinor: number;
  acceptingTips: boolean;
  turnstileSiteKey: string | null;
  demoMode: boolean;
}

type Checkout =
  | { kind: "redirect"; url: string }
  | {
      /** Razorpay Checkout on the creator's own account (their public key id). */
      kind: "razorpay";
      keyId: string;
      orderId: string;
      amountMinor: number;
      currency: string;
      name: string;
      description: string;
      prefill: { name?: string; email?: string };
    };

/** What Razorpay Checkout hands its success handler. */
type RazorpaySuccess = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

type RazorpayInstance = {
  open: () => void;
  on: (event: "payment.failed", cb: (r: { error?: { description?: string; reason?: string } }) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => RazorpayInstance;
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
    s.onerror = () =>
      reject(
        new Error("Couldn't load a required script. Check your connection."),
      );
    document.head.appendChild(s);
  });
}

/** Cloudflare Turnstile (usually invisible). Calls onToken with a fresh single-use token. */
function useTurnstile(
  siteKey: string | null,
  el: React.RefObject<HTMLDivElement | null>,
  onToken: (t: string) => void,
) {
  const widgetId = useRef<string | null>(null);
  useEffect(() => {
    if (!siteKey || !el.current) return;
    let cancelled = false;
    loadScript(
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit",
      () => !!window.turnstile,
    )
      .then(() => {
        if (cancelled || !el.current || !window.turnstile || widgetId.current)
          return;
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
  return loadScript(
    "https://checkout.razorpay.com/v1/checkout.js",
    () => !!window.Razorpay,
  );
}

/**
 * Opens Razorpay Checkout. Resolves with the payment details on success, or null if the fan closed it.
 * A failed attempt doesn't close the checkout (the fan can retry there), so it's only reported via onFailed.
 */
function payWithRazorpay(
  c: Extract<Checkout, { kind: "razorpay" }>,
  onFailed: (msg: string) => void,
): Promise<RazorpaySuccess | null> {
  return new Promise((resolve) => {
    const rzp = new window.Razorpay!({
      key: c.keyId,
      order_id: c.orderId,
      amount: c.amountMinor,
      currency: c.currency,
      name: c.name,
      description: c.description,
      prefill: c.prefill,
      theme: { color: "#ff7a3d" },
      handler: (res: RazorpaySuccess) => resolve(res),
      modal: { ondismiss: () => resolve(null), confirm_close: true },
    });
    rzp.on("payment.failed", (r) =>
      onFailed(r.error?.description || "Payment failed"),
    );
    rzp.open();
  });
}

export function TipForm({
  handle,
  config,
  source,
}: {
  handle: string;
  config: TipPageConfig;
  source?: string;
}) {
  const router = useRouter();
  const presets = config.presetAmountsMinor;
  const [amountMinor, setAmountMinor] = useState<number | null>(
    presets[1] ?? presets[0] ?? null,
  );
  const [custom, setCustom] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [media, setMedia] = useState<string | null>(null);
  const [mediaTab, setMediaTab] = useState<MediaKind>("sticker");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [humanToken, setHumanToken] = useState("");
  const turnstileEl = useRef<HTMLDivElement>(null);
  const resetTurnstile = useTurnstile(
    config.turnstileSiteKey,
    turnstileEl,
    setHumanToken,
  );
  const needsHuman = !!config.turnstileSiteKey;

  const effective = custom ? toMinor(custom) : amountMinor;
  const tooLow = effective !== null && effective < config.minAmountMinor;
  const mediaLocked =
    effective === null || effective < config.mediaMinAmountMinor;
  // A picked sticker only goes out if the amount still qualifies for one.
  const sendMedia = config.mediaEnabled && !mediaLocked ? media : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!effective || tooLow)
      return setError(`Minimum is ${formatMoney(config.minAmountMinor)}`);
    if (!config.allowAnonymous && !name.trim())
      return setError("Please enter your name");
    setBusy(true);
    try {
      const { tipId, checkout } = await api<{
        tipId: string;
        checkout: Checkout;
      }>("POST", `/api/c/${handle}/tips`, {
        amountMinor: effective,
        name,
        message,
        media: sendMedia,
        email,
        ...(source ? { source } : {}),
        ...(needsHuman ? { turnstileToken: humanToken } : {}),
      });

      if (checkout.kind === "redirect") {
        window.location.href = checkout.url;
        return;
      }
      await loadRazorpay();
      const paid = await payWithRazorpay(checkout, (msg) =>
        setError(`${msg}. You can try again in the payment window.`),
      );
      if (!paid) {
        // Closed the checkout without paying.
        setBusy(false);
        return;
      }
      setError("");
      // Checkout says it's paid, but that isn't trusted on its own: the server checks Razorpay's signature
      // and asks the creator's Razorpay account directly, then the alert goes to the stream. A hiccup
      // here only means the status page waits a moment (the webhook / reconcile job settle it too).
      const res = await api<{ status: string }>(
        "POST",
        `/api/tips/${tipId}/verify`,
        { paymentId: paid.razorpay_payment_id, signature: paid.razorpay_signature },
      ).catch(() => ({ status: "pending" }));
      if (res.status === "failed") {
        setError("Payment failed. Please try again.");
        setBusy(false);
        return;
      }
      router.push(`/tip/${tipId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
      // Turnstile tokens are single-use: get a fresh one for the next attempt.
      setHumanToken("");
      resetTurnstile();
    }
  }

  const previewTier = tier(
    effective && !tooLow ? effective : config.minAmountMinor,
  );

  return (
    <form
      onSubmit={submit}
      className="glass grain relative space-y-6 rounded-[var(--radius-panel)] p-5 sm:p-7"
    >
      <div>
        <p className="mb-3 text-sm text-muted">Choose an amount</p>
        <div className="grid grid-cols-3 gap-2">
          {presets.map((p) => {
            const active = !custom && amountMinor === p;
            return (
              <button
                type="button"
                key={p}
                onClick={() => {
                  setAmountMinor(p);
                  setCustom("");
                }}
                className={`rounded-2xl border py-3.5 text-lg font-medium tracking-tight transition duration-200 active:scale-[0.97] ${
                  active
                    ? "border-brand bg-brand text-white shadow-[0_10px_30px_-10px_rgb(255_122_61/0.7)]"
                    : "border-line bg-white/[0.03] text-ink/90 hover:border-white/20 hover:bg-white/[0.06]"
                }`}
              >
                {formatMoney(p)}
              </button>
            );
          })}
          <div className="relative col-span-3">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint">
              ₹
            </span>
            <Input
              inputMode="decimal"
              placeholder="Custom amount"
              value={custom}
              onChange={(e) => setCustom(e.target.value.replace(/[^\d.]/g, ""))}
              className="pl-8"
              aria-label="Custom amount in rupees"
            />
          </div>
        </div>
        {tooLow && (
          <p className="mt-2 text-xs text-warn">
            Minimum is {formatMoney(config.minAmountMinor)}
          </p>
        )}
      </div>

      <div className="space-y-3">
        <Input
          placeholder={
            config.allowAnonymous ? "Your name (optional)" : "Your name"
          }
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="Your name"
        />
        {config.messageMaxLen > 0 && (
          <div className="relative">
            <textarea
              placeholder="Say something to the stream…"
              maxLength={config.messageMaxLen}
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              aria-label="Message"
              className="w-full resize-none rounded-2xl border border-line bg-white/[0.03] px-4 py-3 text-ink transition outline-none placeholder:text-faint focus:border-white/30 focus:bg-white/[0.05] focus:ring-4 focus:ring-white/[0.04]"
            />
            <span className="pointer-events-none absolute right-3 bottom-3 font-mono text-[11px] text-faint">
              {message.length}/{config.messageMaxLen}
            </span>
          </div>
        )}
        <Input
          type="email"
          placeholder="Email for receipt (optional)"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-label="Email for receipt"
        />
      </div>

      {config.mediaEnabled && (
        <div>
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm text-muted">Add a sticker or GIF</p>
            <div
              role="tablist"
              aria-label="Sticker or GIF"
              className="flex rounded-full border border-line bg-white/[0.03] p-0.5 text-xs"
            >
              {(["sticker", "gif"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={mediaTab === k}
                  onClick={() => setMediaTab(k)}
                  className={`rounded-full px-3 py-1 font-medium transition ${mediaTab === k ? "bg-brand text-white" : "text-muted hover:text-ink"}`}
                >
                  {k === "sticker" ? "Stickers" : "GIFs"}
                </button>
              ))}
            </div>
          </div>
          {mediaLocked && config.mediaMinAmountMinor > 0 ? (
            <p className="rounded-2xl border border-dashed border-line px-4 py-3 text-xs text-muted">
              Tip {formatMoney(config.mediaMinAmountMinor)} or more to add a
              sticker or GIF.
            </p>
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {MEDIA.filter((m) => m.kind === mediaTab).map((m) => {
                const on = media === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMedia(on ? null : m.id)}
                    aria-pressed={on}
                    aria-label={`${m.label} ${m.kind === "gif" ? "GIF" : "sticker"}`}
                    className={`relative rounded-2xl p-0.5 transition active:scale-95 ${on ? "ring-2 ring-brand ring-offset-2 ring-offset-[var(--color-panel)]" : "opacity-85 hover:opacity-100"}`}
                  >
                    <MediaArt id={m.id} className="block h-auto w-full" />
                    {on && (
                      <span className="absolute -top-1.5 -right-1.5 grid h-5 w-5 place-items-center rounded-full bg-brand text-[11px] font-bold text-white">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          {sendMedia && (
            <p className="mt-2 flex items-center gap-2 text-xs text-muted">
              Added:{" "}
              <span className="text-ink">{mediaById(sendMedia)?.label}</span>
              <button
                type="button"
                onClick={() => setMedia(null)}
                className="text-brand hover:underline"
              >
                Remove
              </button>
            </p>
          )}
        </div>
      )}

      {/* Live preview: rendered exactly like the on-stream alert */}
      <div>
        <p className="mb-2 font-mono text-[11px] tracking-[0.14em] text-faint uppercase">
          Preview on stream
        </p>
        <div
          className="overflow-hidden rounded-2xl border border-white/10 transition-shadow duration-500"
          style={{ boxShadow: `0 18px 50px -18px ${previewTier.glow}` }}
        >
          <div
            className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors duration-500"
            style={{
              background: `linear-gradient(100deg, ${previewTier.from}, ${previewTier.to})`,
            }}
          >
            <span className="truncate font-bold text-white drop-shadow">
              {name.trim() || "Anonymous"}
            </span>
            <span className="text-lg font-black text-white drop-shadow">
              {effective && !tooLow ? formatMoney(effective) : "₹—"}
            </span>
          </div>
          {sendMedia && (
            <div className="flex justify-center bg-black/70 pt-3">
              <MediaArt id={sendMedia} className="h-20 w-20" />
            </div>
          )}
          <p className="bg-black/70 px-4 py-3 text-sm font-medium break-words text-white/90">
            {message || (
              <span className="text-white/40">
                Your message will appear here
              </span>
            )}
          </p>
        </div>
      </div>

      {needsHuman && <div ref={turnstileEl} className="min-h-[65px]" />}
      <ErrorText>{error}</ErrorText>
      <Button
        type="submit"
        variant="ember"
        disabled={busy || !effective || tooLow || (needsHuman && !humanToken)}
        className="w-full py-4 text-base"
      >
        {busy
          ? "Opening payment…"
          : needsHuman && !humanToken
            ? "Checking you're human…"
            : `Pay ${effective && !tooLow ? formatMoney(effective) : ""}`}
      </Button>
      <p className="text-center font-mono text-[11px] tracking-wide text-faint">
        UPI · CARDS · NETBANKING · SECURED BY RAZORPAY
      </p>
    </form>
  );
}
