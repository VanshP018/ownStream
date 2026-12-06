import type { WebSocket } from "ws";
import { and, eq, isNull } from "drizzle-orm";
import type { AlertPayload, OverlayToServer, ServerToOverlay } from "@ownstream/shared";
import type { Db } from "../db/client";
import { alertSettings, creators, overlayTokens } from "../db/schema";
import type { TipService } from "../tips/service";
import type { Bus } from "./bus";

interface CreatorRoom {
  sockets: Map<WebSocket, { token: string }>;
  current: {
    tipId: string;
    isTest: boolean;
    timer: NodeJS.Timeout;
    attempts: number;
    alert: AlertPayload;
    /** Overlays that received this alert. If all of them drop, it's re-delivered immediately. */
    sentTo: Set<WebSocket>;
  } | null;
  paused: boolean;
  pumping: boolean;
  /** A queue change arrived while pumping; pump again afterwards so it isn't lost. */
  repump: boolean;
  testQueue: AlertPayload[];
  /** Delivery attempts per tip without an ack (overlay crashed mid-alert etc.). */
  attempts: Map<string, number>;
}

const ACK_GRACE_MS = 20_000;
const MAX_ATTEMPTS = 3;

/**
 * Pushes alerts to OBS browser-source overlays, one at a time per creator.
 *
 *   pump(): idle + connected + not paused → send head of queue to every overlay socket
 *   overlay plays it → alert.ack → mark shown → pump() again
 *
 * Tips stay QUEUED in Postgres until acked, so nothing is lost if OBS is closed: the queue
 * drains when the overlay reconnects (plan.md §14).
 */
export class RealtimeGateway {
  private rooms = new Map<string, CreatorRoom>();

  constructor(
    private db: Db,
    private tipService: TipService,
    bus: Bus,
    private log: { info: (o: object, m?: string) => void; error: (o: object, m?: string) => void },
  ) {
    bus.on("queue.changed", ({ creatorId }) => void this.pump(creatorId));
  }

  private room(creatorId: string): CreatorRoom {
    let r = this.rooms.get(creatorId);
    if (!r) {
      r = { sockets: new Map(), current: null, paused: false, pumping: false, repump: false, testQueue: [], attempts: new Map() };
      this.rooms.set(creatorId, r);
    }
    return r;
  }

  async handleConnection(socket: WebSocket, token: string | undefined): Promise<void> {
    const send = (msg: ServerToOverlay) => socket.send(JSON.stringify(msg));

    // Attach handlers synchronously, BEFORE any await. A socket can close (OBS reload, React
    // dev double-mount) while the token lookup is in flight; a listener added afterwards would
    // never fire and the dead socket would sit in the room forever.
    let creatorId: string | null = null;
    let closed = false;
    const pendingAcks: OverlayToServer[] = [];
    let alive = true;
    const ping = setInterval(() => {
      // Keepalive: OBS can leave half-open sockets around after sleep/network changes.
      if (!alive) return socket.terminate();
      alive = false;
      socket.ping();
    }, 30_000);
    socket.on("pong", () => (alive = true));
    socket.on("message", (data) => {
      let msg: OverlayToServer;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return;
      }
      if (msg.type !== "alert.ack") return;
      if (creatorId) void this.onAck(creatorId, msg.tipId, msg.state);
      else pendingAcks.push(msg);
    });
    socket.on("close", () => {
      closed = true;
      clearInterval(ping);
      if (creatorId) this.onSocketClosed(creatorId, socket);
    });

    if (!token) {
      send({ type: "error", message: "Missing overlay token" });
      return socket.close(4001, "missing token");
    }
    const [row] = await this.db
      .select({ creatorId: overlayTokens.creatorId, handle: creators.handle, displayName: creators.displayName })
      .from(overlayTokens)
      .innerJoin(creators, eq(creators.id, overlayTokens.creatorId))
      .where(and(eq(overlayTokens.token, token), isNull(overlayTokens.revokedAt)));
    if (closed) return;
    if (!row) {
      send({ type: "error", message: "Invalid or revoked overlay URL. Copy the new one from your dashboard." });
      return socket.close(4003, "invalid token");
    }

    creatorId = row.creatorId;
    const room = this.room(creatorId);
    room.sockets.set(socket, { token });
    send({ type: "hello", creator: { handle: row.handle ?? "", displayName: row.displayName } });
    this.log.info({ creatorId, overlays: room.sockets.size }, "overlay connected");

    // Acks the overlay sent while we were authenticating (e.g. for an alert it finished
    // playing just before a reconnect).
    for (const m of pendingAcks) if (m.type === "alert.ack") await this.onAck(creatorId, m.tipId, m.state);

    void this.pump(creatorId);
  }

  private onSocketClosed(creatorId: string, socket: WebSocket) {
    const room = this.room(creatorId);
    room.sockets.delete(socket);
    this.log.info({ creatorId, overlays: room.sockets.size }, "overlay disconnected");
    const cur = room.current;
    if (!cur) return;
    cur.sentTo.delete(socket);
    if (cur.sentTo.size > 0) return; // another overlay is still showing it
    // Every overlay that was showing this alert is gone: it stays QUEUED in the DB. Re-deliver
    // now to any remaining overlay (or on reconnect) instead of waiting for the ack timeout.
    clearTimeout(cur.timer);
    room.current = null;
    if (cur.isTest) room.testQueue.unshift(cur.alert);
    void this.pump(creatorId);
  }

  private async onAck(creatorId: string, tipId: string, state: "shown" | "skipped") {
    const room = this.room(creatorId);
    if (!room.current || room.current.tipId !== tipId) return; // stale or duplicate ack
    const { isTest, timer } = room.current;
    clearTimeout(timer);
    room.current = null;
    room.attempts.delete(tipId);
    if (!isTest) {
      try {
        await this.tipService.markDisplayed(creatorId, tipId, state === "skipped" ? "skipped" : "shown");
      } catch (err) {
        this.log.error({ err, tipId }, "failed to mark tip displayed");
      }
    }
    void this.pump(creatorId);
  }

  async pump(creatorId: string): Promise<void> {
    const room = this.room(creatorId);
    if (room.pumping) {
      room.repump = true;
      return;
    }
    if (room.paused || room.current || room.sockets.size === 0) return;
    room.pumping = true;
    room.repump = false;
    try {
      let alert: AlertPayload | undefined = room.testQueue.shift();
      if (!alert) {
        const tip = await this.tipService.nextQueued(creatorId);
        if (!tip) return;
        const [s] = await this.db.select().from(alertSettings).where(eq(alertSettings.creatorId, creatorId));
        alert = {
          tipId: tip.id,
          name: tip.supporterName,
          amountMinor: tip.amountMinor,
          currency: "INR",
          message: tip.message,
          media: tip.media ?? null,
          durationMs: s?.durationMs ?? 8000,
          sound: s?.soundEnabled ?? true,
          tts: !!s?.ttsEnabled && tip.amountMinor >= (s?.ttsMinAmountMinor ?? 0) && tip.message.length > 0,
          isTest: false,
        };
      }
      this.deliver(creatorId, room, alert);
    } catch (err) {
      this.log.error({ err, creatorId }, "pump failed");
    } finally {
      room.pumping = false;
      if (room.repump) void this.pump(creatorId);
    }
  }

  private deliver(creatorId: string, room: CreatorRoom, alert: AlertPayload) {
    const attempts = (room.attempts.get(alert.tipId) ?? 0) + 1;
    room.attempts.set(alert.tipId, attempts);

    const timer = setTimeout(() => {
      // No ack: overlay hung or crashed. Retry a few times, then give up so the queue isn't blocked forever.
      if (room.current?.tipId !== alert.tipId) return;
      room.current = null;
      if (attempts >= MAX_ATTEMPTS) {
        this.log.error({ creatorId, tipId: alert.tipId }, "alert never acked; skipping");
        room.attempts.delete(alert.tipId);
        if (!alert.isTest) void this.tipService.markDisplayed(creatorId, alert.tipId, "skipped");
      } else if (alert.isTest) {
        room.testQueue.unshift(alert);
      }
      void this.pump(creatorId);
    }, alert.durationMs + ACK_GRACE_MS);

    const msg = JSON.stringify({ type: "alert.show", alert } satisfies ServerToOverlay);
    const sentTo = new Set<WebSocket>();
    for (const s of room.sockets.keys()) {
      if (s.readyState !== s.OPEN) continue;
      s.send(msg);
      sentTo.add(s);
    }
    room.current = { tipId: alert.tipId, isTest: alert.isTest, timer, attempts, alert, sentTo };
    if (sentTo.size === 0) {
      // No live overlay after all; undo and wait for a reconnect.
      clearTimeout(timer);
      room.current = null;
      room.attempts.set(alert.tipId, attempts - 1);
      if (alert.isTest) room.testQueue.unshift(alert);
    }
  }

  // ───────────────────────── creator controls ─────────────────────────

  async sendTestAlert(creatorId: string, alert: Omit<AlertPayload, "tipId" | "isTest">) {
    const room = this.room(creatorId);
    room.testQueue.push({ ...alert, tipId: `test_${Date.now()}`, isTest: true });
    await this.pump(creatorId);
  }

  control(creatorId: string, action: "pause" | "resume" | "skip") {
    const room = this.room(creatorId);
    const broadcast = (msg: ServerToOverlay) => {
      for (const s of room.sockets.keys()) s.send(JSON.stringify(msg));
    };
    if (action === "pause") {
      room.paused = true;
      broadcast({ type: "control.pause" });
    } else if (action === "resume") {
      room.paused = false;
      broadcast({ type: "control.resume" });
      void this.pump(creatorId);
    } else {
      // Overlay hides the alert and replies alert.ack(skipped).
      broadcast({ type: "control.skip" });
    }
  }

  /** Disconnects overlays using a rotated token (e.g. URL leaked on stream). */
  revokeToken(creatorId: string, token: string) {
    const room = this.rooms.get(creatorId);
    if (!room) return;
    for (const [s, meta] of room.sockets) {
      if (meta.token === token) {
        s.send(JSON.stringify({ type: "error", message: "This overlay URL was rotated." } satisfies ServerToOverlay));
        s.close(4003, "token rotated");
      }
    }
  }

  /** Graceful shutdown: close every overlay with 1012 ("service restart") so it reconnects quickly. */
  shutdown() {
    for (const room of this.rooms.values()) {
      if (room.current) clearTimeout(room.current.timer);
      room.current = null;
      for (const s of room.sockets.keys()) s.close(1012, "server restarting");
    }
  }

  status(creatorId: string) {
    const room = this.rooms.get(creatorId);
    return {
      overlaysConnected: room?.sockets.size ?? 0,
      paused: room?.paused ?? false,
      showing: room?.current ? room.current.tipId : null,
    };
  }
}
