"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { AuthShell } from "@/components/auth-shell";
import { RazorpayConnect } from "@/components/razorpay-connect";

/** Onboarding step 2: connect Razorpay so the tip page can take tips. Skippable (Payments page later). */
export default function OnboardingPayments() {
  const router = useRouter();
  const { me } = useMe();
  const [busy, setBusy] = useState(false);

  // Already connected (e.g. came back here later): nothing to do.
  useEffect(() => {
    if (me?.payments) router.replace("/dashboard");
  }, [me, router]);

  return (
    <AuthShell>
      <div className="flex items-center justify-between gap-3">
        <span className="card-site inline-flex items-center gap-2 rounded-full px-3 py-1 text-[13px] text-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-[linear-gradient(135deg,#feeae1,#c0cef2)]" /> Step 2 of 2
        </span>
        <span className="flex gap-1.5" aria-hidden>
          <span className="h-1 w-6 rounded-full bg-[linear-gradient(135deg,#feeae1,#c0cef2)]" />
          <span className="h-1 w-6 rounded-full bg-[linear-gradient(135deg,#feeae1,#c0cef2)]" />
        </span>
      </div>
      <h1 className="mt-5 text-[2rem] leading-tight font-light tracking-[-0.035em] title-sheen">Get paid</h1>
      <p className="mt-2 mb-8 text-[15px] leading-relaxed text-muted">
        Connect your Razorpay account. Tips land there directly and 100% of them are yours.
      </p>

      <RazorpayConnect onConnected={() => router.push("/dashboard")} />

      <div className="mt-8 flex flex-col items-center gap-2 border-t border-line pt-5 text-center text-xs text-muted">
        <Link href="/dashboard" className="hover:text-ink">
          Skip for now, I&apos;ll do it later
        </Link>
        {me?.availableGateways.includes("mock") && (
          <button
            type="button"
            disabled={busy}
            className="text-brand-2 hover:underline disabled:opacity-40"
            onClick={async () => {
              setBusy(true);
              try {
                await api("PUT", "/api/me/payments", { provider: "mock" });
                router.push("/dashboard");
              } catch {
                setBusy(false);
              }
            }}
          >
            Just exploring? Try simulated payments
          </button>
        )}
      </div>
    </AuthShell>
  );
}
