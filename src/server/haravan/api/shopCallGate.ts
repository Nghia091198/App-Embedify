import { CallPriority } from './callPriority.js';

export interface ShopCallGateOptions {
  maxConcurrent: number;
  maxBackground: number;
}

interface Waiter {
  priority: CallPriority;
  start: () => void;
}

interface ShopLane {
  active: number;
  backgroundActive: number;
  queue: Waiter[];
}

export type ReleaseCall = () => void;

export class ShopCallGate {
  private readonly lanes = new Map<string, ShopLane>();

  constructor(private readonly options: ShopCallGateOptions) {}

  acquire(shopKey: string, priority: CallPriority): Promise<ReleaseCall> {
    const lane = this.laneOf(shopKey);
    return new Promise((resolve) => {
      lane.queue.push({ priority, start: () => resolve(this.releaseFor(shopKey, lane, priority)) });
      this.drain(lane);
    });
  }

  snapshot(shopKey: string): { active: number; backgroundActive: number; waiting: number } {
    const lane = this.lanes.get(shopKey);
    return { active: lane?.active ?? 0, backgroundActive: lane?.backgroundActive ?? 0, waiting: lane?.queue.length ?? 0 };
  }

  private laneOf(shopKey: string): ShopLane {
    let lane = this.lanes.get(shopKey);
    if (!lane) {
      lane = { active: 0, backgroundActive: 0, queue: [] };
      this.lanes.set(shopKey, lane);
    }
    return lane;
  }

  private releaseFor(shopKey: string, lane: ShopLane, priority: CallPriority): ReleaseCall {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      lane.active -= 1;
      if (priority === CallPriority.Background) lane.backgroundActive -= 1;
      this.drain(lane);
      if (lane.active === 0 && lane.queue.length === 0) this.lanes.delete(shopKey);
    };
  }

  private drain(lane: ShopLane): void {
    while (lane.active < this.options.maxConcurrent) {
      const next = this.nextWaiter(lane);
      if (!next) return;
      lane.queue.splice(lane.queue.indexOf(next), 1);
      lane.active += 1;
      if (next.priority === CallPriority.Background) lane.backgroundActive += 1;
      next.start();
    }
  }

  private nextWaiter(lane: ShopLane): Waiter | undefined {
    const interactive = lane.queue.find((waiter) => waiter.priority === CallPriority.Interactive);
    if (interactive) return interactive;
    if (lane.backgroundActive >= this.options.maxBackground) return undefined;
    return lane.queue.find((waiter) => waiter.priority === CallPriority.Background);
  }
}
