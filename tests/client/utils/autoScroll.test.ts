import { describe, expect, it } from 'vitest';
import { advanceAutoScroll, ScrollDirection, type AutoScrollState } from '@/client/utils/autoScroll';

const EDGE_PAUSE_MS = 2500;
const PX_PER_SECOND = 30;

function step(now: number, elapsedMs: number, maxScroll = 1000) {
  return { now, elapsedMs, maxScroll, pxPerSecond: PX_PER_SECOND, edgePauseMs: EDGE_PAUSE_MS };
}

function state(overrides: Partial<AutoScrollState> = {}): AutoScrollState {
  return { position: 100, direction: ScrollDirection.Down, holdUntil: 0, ...overrides };
}

describe('advanceAutoScroll', () => {
  it('đi xuống đúng tốc độ: 30 px mỗi giây', () => {
    expect(advanceAutoScroll(state(), step(10_000, 1000)).position).toBe(130);
    expect(advanceAutoScroll(state(), step(10_000, 16)).position).toBeCloseTo(100.48);
  });

  it('đi lên khi hướng là Up', () => {
    expect(advanceAutoScroll(state({ direction: ScrollDirection.Up }), step(10_000, 1000)).position).toBe(70);
  });

  it('chưa hết thời gian dừng thì đứng yên', () => {
    const holding = state({ holdUntil: 5000 });
    expect(advanceAutoScroll(holding, step(4999, 1000))).toBe(holding);
  });

  it('chạm đáy thì dừng ở đáy, đổi sang đi lên và nghỉ ở mép', () => {
    const next = advanceAutoScroll(state({ position: 990 }), step(10_000, 1000));
    expect(next).toEqual({ position: 1000, direction: ScrollDirection.Up, holdUntil: 10_000 + EDGE_PAUSE_MS });
  });

  it('chạm đỉnh thì dừng ở đỉnh, đổi sang đi xuống và nghỉ ở mép', () => {
    const next = advanceAutoScroll(state({ position: 10, direction: ScrollDirection.Up }), step(10_000, 1000));
    expect(next).toEqual({ position: 0, direction: ScrollDirection.Down, holdUntil: 10_000 + EDGE_PAUSE_MS });
  });

  it('ảnh không dài hơn khung thì không cuộn', () => {
    const current = state({ position: 0 });
    expect(advanceAutoScroll(current, step(10_000, 1000, 0))).toBe(current);
  });

  it('một vòng xuống rồi lên không vượt quá hai mép', () => {
    let current = state({ position: 0 });
    let now = 0;
    for (let frame = 0; frame < 10_000; frame += 1) {
      now += 16;
      current = advanceAutoScroll(current, step(now, 16, 300));
      expect(current.position).toBeGreaterThanOrEqual(0);
      expect(current.position).toBeLessThanOrEqual(300);
    }
  });
});
