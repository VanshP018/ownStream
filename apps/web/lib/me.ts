"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { AlertSettings, ModerationSettings } from "@ownstream/shared";
import { api, ApiError } from "./api";

export interface Me {
  creator: { id: string; email: string; handle: string | null; displayName: string; bio: string };
  tipPage: {
    minAmountMinor: number;
    presetAmountsMinor: number[];
    messageMaxLen: number;
    allowAnonymous: boolean;
    mediaEnabled: boolean;
    mediaMinAmountMinor: number;
  };
  alerts: AlertSettings;
  moderation: ModerationSettings;
  payout: {
    provider: string;
    status: "pending" | "active" | "suspended";
    accountId: string | null;
    bankLast4: string | null;
    bankStatus: "pending" | "verified" | "failed" | null;
  } | null;
  paymentProvider: "mock" | "razorpay";
  platformFeeBps: number;
  urls: { tipPage: string; alertsOverlay: string; widgetOverlay: string } | null;
}

/** Loads the logged-in creator; redirects to /login or /onboarding as needed. */
export function useMe() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);

  const reload = useCallback(async () => {
    try {
      const m = await api<Me>("GET", "/api/me");
      if (!m.creator.handle) return router.replace("/onboarding");
      setMe(m);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) router.replace("/login");
    }
  }, [router]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { me, reload };
}
