import { EventEmitter } from "node:events";

/**
 * In-process event bus. The MVP runs API + worker + realtime in one process (plan.md §6),
 * so an EventEmitter is enough. When the realtime gateway is split out, swap this for
 * Redis pub/sub behind the same interface.
 */
export interface BusEvents {
  /** A tip entered (or re-entered) the creator's alert queue. */
  "queue.changed": { creatorId: string };
  /** Any tip status change, for dashboards. */
  "tip.changed": { creatorId: string; tipId: string; status: string };
}

export class Bus {
  private ee = new EventEmitter();
  emit<K extends keyof BusEvents>(event: K, payload: BusEvents[K]) {
    this.ee.emit(event, payload);
  }
  on<K extends keyof BusEvents>(event: K, fn: (payload: BusEvents[K]) => void) {
    this.ee.on(event, fn);
    return () => this.ee.off(event, fn);
  }
}
