/** WebSocket protocol between the realtime gateway and overlays (plan.md §8). */

export interface AlertPayload {
  tipId: string;
  name: string;
  amountMinor: number;
  currency: "INR";
  message: string;
  /** Built-in sticker or GIF id, or null. */
  media: string | null;
  durationMs: number;
  sound: boolean;
  tts: boolean;
  isTest: boolean;
}

export type ServerToOverlay =
  | { type: "hello"; creator: { handle: string; displayName: string } }
  | { type: "alert.show"; alert: AlertPayload }
  | { type: "control.skip" }
  | { type: "control.pause" }
  | { type: "control.resume" }
  | { type: "error"; message: string };

export type OverlayToServer =
  | { type: "alert.ack"; tipId: string; state: "shown" | "skipped" }
  | { type: "ping" };
