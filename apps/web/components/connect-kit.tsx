"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Button } from "./ui";

type OverlayStatus = { overlaysConnected: number; paused: boolean; showing: string | null };

/** Live "is OBS connected?" banner with a test-alert button. Polls every 3s. */
export function ConnectStatus() {
  const [status, setStatus] = useState<OverlayStatus | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const poll = () => api<OverlayStatus>("GET", "/api/me/overlay/status").then(setStatus).catch(() => {});
    poll();
    const id = setInterval(poll, 3000);
    return () => clearInterval(id);
  }, []);

  const connected = (status?.overlaysConnected ?? 0) > 0;
  return (
    <div className={`flex flex-wrap items-center gap-4 rounded-2xl border bg-panel/70 px-5 py-4 ${connected ? "border-ok/30" : "border-line"}`}>
      <span className={`grid h-9 w-9 place-items-center rounded-full ${connected ? "bg-ok/15" : "bg-white/[0.05]"}`}>
        <span className={`h-2.5 w-2.5 rounded-full ${connected ? "live-dot bg-ok" : "bg-white/30"}`} />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <p className={`text-sm ${connected ? "text-ok" : "text-ink"}`}>
          {status === null
            ? "Checking connection…"
            : connected
              ? `Connected: ${status.overlaysConnected} overlay${status.overlaysConnected === 1 ? "" : "s"} running`
              : "Not connected yet"}
        </p>
        <p className="text-xs text-muted">
          {connected ? "You're all set. Send a test alert to see how it looks." : "This turns green the moment your streaming app loads the overlay."}
        </p>
      </div>
      <Button
        variant="ghost"
        className="text-xs"
        onClick={async () => {
          await api("POST", "/api/me/overlay/test-alert");
          setSent(true);
          setTimeout(() => setSent(false), 2500);
        }}
      >
        {sent ? "Sent ✓" : "Send test alert"}
      </Button>
    </div>
  );
}
