"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { formatMoney } from "@ownstream/shared";
import { api } from "@/lib/api";

type Status = { status: "pending" | "received" | "shown" | "failed" | "expired" | "refunded"; amountMinor: number; handle: string; displayName: string };

const COPY: Record<Status["status"], { icon: string; title: string; body: string }> = {
  pending: { icon: "⏳", title: "Confirming your payment…", body: "This usually takes a few seconds. Keep this page open." },
  received: { icon: "✅", title: "Sent!", body: "Your tip is confirmed and your message is in the queue for the stream." },
  shown: { icon: "🎉", title: "You're on stream!", body: "Your message was shown live. Thanks for supporting!" },
  failed: { icon: "❌", title: "Payment failed", body: "No money was taken. You can try again." },
  expired: { icon: "⌛", title: "Payment not completed", body: "We didn't receive a payment for this tip. If money was debited, it will be auto-refunded by your bank." },
  refunded: { icon: "↩️", title: "Refunded", body: "This tip was refunded." },
};

export default function TipStatusPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [s, setS] = useState<Status | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let tries = 0;
    const poll = async () => {
      try {
        const res = await api<Status>("GET", `/api/tips/${id}/status`);
        setS(res);
        // Keep polling while waiting for payment, and a little after so "shown" can appear.
        if ((res.status === "pending" || res.status === "received") && tries++ < 300) timer = setTimeout(poll, 2000);
      } catch {
        setNotFound(true);
      }
    };
    void poll();
    return () => clearTimeout(timer);
  }, [id]);

  if (notFound) return <Centered icon="🤷" title="Tip not found" body="Check the link from your receipt." />;
  if (!s) return <Centered icon="⏳" title="Loading…" body="" />;
  const c = COPY[s.status];
  return (
    <Centered icon={c.icon} title={c.title} body={c.body}>
      <p className="mt-2 text-lg font-semibold text-brand-2">
        {formatMoney(s.amountMinor)} to {s.displayName}
      </p>
      <Link href={`/@${s.handle}`} className="mt-6 inline-block rounded-xl border border-line bg-panel-2 px-4 py-2.5 text-sm font-semibold hover:bg-line">
        {s.status === "failed" || s.status === "expired" ? "Try again" : "Send another"}
      </Link>
    </Centered>
  );
}

function Centered({ icon, title, body, children }: { icon: string; title: string; body: string; children?: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-6xl">{icon}</p>
      <h1 className="mt-4 text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-muted">{body}</p>
      {children}
    </main>
  );
}
