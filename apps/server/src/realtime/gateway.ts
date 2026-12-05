import type { WebSocket } from "ws";
import { and, eq, isNull } from "drizzle-orm";
import type { AlertPayload, OverlayToServer, ServerToOverlay } from "@ownstream/shared";
import type { Db } from "../db/client";
import { alertSettings, creators, overlayTokens } from "../db/schema";
import type { TipService } from "../tips/service";
import type { Bus } from "./bus";

interface CreatorRoom {
  sockets: Map<WebSocket, { token: string }>;
  current: { tipId: string; isTest: boolean; timer: NodeJS.Timeout; attempts: number } | null;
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
    if (!token) {
      send({ type: "error", message: "Missing overlay token" });
      return socket.close(4001, "missing token");
    }
    const [row] = await this.db
      .select({ creatorId: overlayTokens.creatorId, handle: creators.handle, displayName: creators.displayName })
      .from(overlayTokens)
      .innerJoin(creators, eq(creators.id, overlayTokens.creatorId))
      .where(and(eq(overlayTokens.token, token), isNull(overlayTokens.revokedAt)));
    if (!row) {
      send({ type: "error", message: "Invalid or revoked overlay URL. Copy the new one from your dashboard." });
      return socket.close(4003, "invalid token");
    }

    const { creatorId } = row;
    const room = this.room(creatorId);
    room.sockets.set(socket, { token });
    send({ type: "hello", creator: { handle: row.handle ?? "", displayName: row.displayName } });
    this.log.info({ creatorId, overlays: room.sockets.size }, "overlay connected");

    // Keepalive: OBS can leave half-open sockets around after sleep/network changes.
    let alive = true;
    socket.on("pong", () => (alive = true));
    const ping = setInterval(() => {
      if (!alive) return socket.terminate();
      alive = false;
      socket.ping();
    }, 30_000);

    socket.on("message", (data) => {
      let msg: OverlayToServer;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return;
      }
      if (msg.type === "alert.ack") void this.onAck(creatorId, msg.tipId, msg.state);
    });

    socket.on("close", () => {
      clearInterval(ping);
      room.sockets.delete(socket);
      this.log.info({ creatorId, overlays: room.sockets.size }, "overlay disconnected");
      if (room.sockets.size === 0 && room.current) {
        // Nobody is showing it; it stays queued (or is dropped if it was a test) and replays on reconnect.
        clearTimeout(room.current.timer);
        room.current = null;
      }
    });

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

    room.current = { tipId: alert.tipId, isTest: alert.isTest, timer, attempts };
    const msg = JSON.stringify({ type: "alert.show", alert } satisfies ServerToOverlay);
    for (const s of room.sockets.keys()) s.send(msg);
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

  status(creatorId: string) {
    const room = this.rooms.get(creatorId);
    return {
      overlaysConnected: room?.sockets.size ?? 0,
      paused: room?.paused ?? false,
      showing: room?.current ? room.current.tipId : null,
    };
  }
}
