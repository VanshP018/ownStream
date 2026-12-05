"use client";

import { useEffect, useRef, useState } from "react";
import type { OverlayToServer, ServerToOverlay } from "@ownstream/shared";
import { WS_URL } from "./api";

export type SocketState = "connecting" | "open" | "closed" | "invalid";

/**
 * Overlay WebSocket with auto-reconnect (exponential backoff, capped at 15s).
 * Close code 4003 = invalid/rotated token → stop retrying.
 */
export function useOverlaySocket(token: string, onMessage: (msg: ServerToOverlay) => void) {
  const [state, setState] = useState<SocketState>("connecting");
  const wsRef = useRef<WebSocket | null>(null);
  // Messages (acks) produced while disconnected; flushed on the next open so the server
  // learns the alert was shown and doesn't replay it.
  const outbox = useRef<OverlayToServer[]>([]);
  const handler = useRef(onMessage);
  handler.current = onMessage;

  useEffect(() => {
    let attempt = 0;
    let stopped = false;
    let retry: ReturnType<typeof setTimeout>;
    // The socket owned by THIS effect run. React can re-run the effect (StrictMode, Fast Refresh,
    // remounts) and the old socket's close event fires later, so never touch wsRef blindly.
    let mine: WebSocket | null = null;

    const connect = () => {
      setState("connecting");
      const ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);
      mine = ws;
      wsRef.current = ws;
      ws.onopen = () => {
        attempt = 0;
        setState("open");
        for (const m of outbox.current.splice(0)) ws.send(JSON.stringify(m));
      };
      ws.onmessage = (e) => {
        try {
          handler.current(JSON.parse(e.data as string) as ServerToOverlay);
        } catch {
          /* ignore malformed */
        }
      };
      ws.onclose = (e) => {
        if (wsRef.current === ws) wsRef.current = null;
        if (stopped) return;
        if (e.code === 4003 || e.code === 4001) {
          setState("invalid");
          return;
        }
        setState("closed");
        const delay = Math.min(15_000, 500 * 2 ** attempt++) + Math.random() * 300;
        retry = setTimeout(connect, delay);
      };
    };
    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      if (mine) {
        // Detach first so a dying socket can't deliver a duplicate alert.show.
        mine.onmessage = null;
        mine.onopen = null;
        mine.close();
        if (wsRef.current === mine) wsRef.current = null;
      }
    };
  }, [token]);

  const send = (msg: OverlayToServer) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify(msg));
    else outbox.current.push(msg);
  };
  return { state, send };
}
