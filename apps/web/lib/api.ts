export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Browser-side call to our API (same-origin via the Next.js /api rewrite). */
export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { "content-type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, json.error ?? `Request failed (${res.status})`);
  return json as T;
}

/** Server-side fetch (Server Components) straight to the API server. */
export async function serverApi<T>(path: string): Promise<T | null> {
  const base = process.env.INTERNAL_API_URL ?? "http://localhost:4000";
  const res = await fetch(`${base}${path}`, { cache: "no-store" });
  if (!res.ok) return null;
  return (await res.json()) as T;
}

/**
 * Overlay WebSocket URL, worked out at runtime so one build works on any domain:
 *  - production: same origin as the page (Caddy routes /ws to the API) → wss://host/ws
 *  - dev: Next.js on :3000, API on :4000 → ws://host:4000/ws (also works from a phone on the LAN)
 */
export function wsUrl(): string {
  if (process.env.NEXT_PUBLIC_WS_URL) return process.env.NEXT_PUBLIC_WS_URL;
  const { protocol, hostname, host, port } = window.location;
  if (port === "3000") return `ws://${hostname}:4000/ws`;
  return `${protocol === "https:" ? "wss" : "ws"}://${host}/ws`;
}
