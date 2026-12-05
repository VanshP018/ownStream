"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { formatMoney } from "@ownstream/shared";
import { api } from "@/lib/api";
import { Button, ErrorText } from "@/components/ui";

type Order = { orderId: string; amountMinor: number; tipId: string; displayName: string; state: { status: string } };

/** Stand-in for the gateway's hosted checkout. Only works with PAYMENT_PROVIDER=mock. */
export default function MockCheckout({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = use(params);
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Order>("GET", `/api/dev/orders/${orderId}`).then(setOrder, (e: Error) => setError(e.message));
  }, [orderId]);

  async function pay(outcome: "success" | "fail", deliverWebhook = true) {
    setBusy(true);
    try {
      await api("POST", `/api/dev/orders/${orderId}/pay`, { outcome, deliverWebhook });
      router.push(`/tip/${order!.tipId}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4">
      <div className="rounded-2xl border-2 border-dashed border-warn/60 bg-panel p-6">
        <p className="mb-4 rounded-lg bg-warn/15 px-3 py-1.5 text-center text-xs font-semibold text-warn">
          TEST MODE: simulated UPI payment, no real money
        </p>
        {order ? (
          <>
            <p className="text-center text-sm text-muted">Paying {order.displayName}</p>
            <p className="my-2 text-center text-4xl font-bold">{formatMoney(order.amountMinor)}</p>
            <p className="mb-6 text-center text-xs text-muted">{order.orderId}</p>
            <div className="space-y-2">
              <Button className="w-full" variant="ok" disabled={busy} onClick={() => pay("success")}>
                ✅ Pay with UPI (success)
              </Button>
              <Button className="w-full" variant="danger" disabled={busy} onClick={() => pay("fail")}>
                ❌ Payment fails
              </Button>
              <Button className="w-full" variant="ghost" disabled={busy} onClick={() => pay("success", false)}>
                📭 Pays, but webhook is lost (tests reconciliation)
              </Button>
            </div>
          </>
        ) : (
          !error && <p className="text-center text-muted">Loading…</p>
        )}
        <ErrorText>{error}</ErrorText>
      </div>
    </main>
  );
}
