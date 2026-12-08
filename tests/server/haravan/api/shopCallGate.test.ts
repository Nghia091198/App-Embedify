import { describe, expect, it } from 'vitest';
import { CallPriority, currentCallPriority, runAsBackground } from '@/server/haravan/api/callPriority';
import { ShopCallGate, type ReleaseCall } from '@/server/haravan/api/shopCallGate';

const SHOP = 'token-shop-a';

function gate() {
  return new ShopCallGate({ maxConcurrent: 2, maxBackground: 1 });
}

async function flush() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function track(promise: Promise<ReleaseCall>) {
  const state: { release: ReleaseCall | null } = { release: null };
  void promise.then((release) => {
    state.release = release;
  });
  return state;
}

describe('ShopCallGate: giới hạn số lượt gọi Haravan cùng lúc của mỗi shop', () => {
  it('không vượt quá số lượt chạy cùng lúc, lượt sau chờ tới khi có chỗ', async () => {
    const g = gate();
    const a = track(g.acquire(SHOP, CallPriority.Interactive));
    const b = track(g.acquire(SHOP, CallPriority.Interactive));
    const c = track(g.acquire(SHOP, CallPriority.Interactive));
    await flush();
    expect([a.release, b.release, c.release].map(Boolean)).toEqual([true, true, false]);
    expect(g.snapshot(SHOP)).toEqual({ active: 2, backgroundActive: 0, waiting: 1 });
    a.release?.();
    await flush();
    expect(c.release).not.toBeNull();
  });

  it('việc người dùng đang chờ được chen lên trước việc chạy nền', async () => {
    const g = gate();
    const first = track(g.acquire(SHOP, CallPriority.Interactive));
    const second = track(g.acquire(SHOP, CallPriority.Interactive));
    await flush();
    const background = track(g.acquire(SHOP, CallPriority.Background));
    const interactive = track(g.acquire(SHOP, CallPriority.Interactive));
    first.release?.();
    await flush();
    expect(interactive.release).not.toBeNull();
    expect(background.release).toBeNull();
    second.release?.();
    await flush();
    expect(background.release).not.toBeNull();
  });

  it('việc chạy nền chỉ chiếm tối đa 1 chỗ, luôn chừa chỗ cho người dùng', async () => {
    const g = gate();
    const bgA = track(g.acquire(SHOP, CallPriority.Background));
    const bgB = track(g.acquire(SHOP, CallPriority.Background));
    const user = track(g.acquire(SHOP, CallPriority.Interactive));
    await flush();
    expect(bgA.release).not.toBeNull();
    expect(bgB.release).toBeNull();
    expect(user.release).not.toBeNull();
  });

  it('mỗi shop một hàng riêng, shop này bận không làm chậm shop khác', async () => {
    const g = gate();
    track(g.acquire(SHOP, CallPriority.Interactive));
    track(g.acquire(SHOP, CallPriority.Interactive));
    const other = track(g.acquire('token-shop-b', CallPriority.Interactive));
    await flush();
    expect(other.release).not.toBeNull();
  });

  it('gọi release nhiều lần không làm lệch bộ đếm; hết việc thì dọn hàng của shop', async () => {
    const g = gate();
    const a = track(g.acquire(SHOP, CallPriority.Background));
    await flush();
    a.release?.();
    a.release?.();
    expect(g.snapshot(SHOP)).toEqual({ active: 0, backgroundActive: 0, waiting: 0 });
  });
});

describe('callPriority', () => {
  it('mặc định là việc người dùng đang chờ; trong runAsBackground là việc nền, kể cả sau await', async () => {
    expect(currentCallPriority()).toBe(CallPriority.Interactive);
    const inside = await runAsBackground(async () => {
      await flush();
      return currentCallPriority();
    });
    expect(inside).toBe(CallPriority.Background);
    expect(currentCallPriority()).toBe(CallPriority.Interactive);
  });
});
