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
  const handler = useRef(onMessage);
  handler.current = onMessage;

  useEffect(() => {
    let attempt = 0;
    let stopped = false;
    let retry: ReturnType<typeof setTimeout>;

    const connect = () => {
      setState("connecting");
      const ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;
      ws.onopen = () => {
        attempt = 0;
        setState("open");
      };
      ws.onmessage = (e) => {
        try {
          handler.current(JSON.parse(e.data as string) as ServerToOverlay);
        } catch {
          /* ignore malformed */
        }
      };
      ws.onclose = (e) => {
        wsRef.current = null;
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
      wsRef.current?.close();
    };
  }, [token]);

  const send = (msg: OverlayToServer) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify(msg));
  };
  return { state, send };
}
