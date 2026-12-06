import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withTimeout } from '@/client/lib/requestTimeout';

describe('withTimeout', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('huỷ sau khi quá thời gian', () => {
    const parent = new AbortController();
    const guard = withTimeout(parent.signal, 1000);
    vi.advanceTimersByTime(999);
    expect(guard.signal.aborted).toBe(false);
    vi.advanceTimersByTime(1);
    expect(guard.signal.aborted).toBe(true);
    expect(parent.signal.aborted).toBe(false);
  });

  it('huỷ theo tín hiệu cha', () => {
    const parent = new AbortController();
    const guard = withTimeout(parent.signal, 1000);
    parent.abort();
    expect(guard.signal.aborted).toBe(true);
  });

  it('cha đã huỷ sẵn thì huỷ ngay', () => {
    const parent = new AbortController();
    parent.abort();
    expect(withTimeout(parent.signal, 1000).signal.aborted).toBe(true);
  });

  it('dispose xoá bộ đếm, không huỷ muộn', () => {
    const parent = new AbortController();
    const guard = withTimeout(parent.signal, 1000);
    guard.dispose();
    vi.advanceTimersByTime(5000);
    expect(guard.signal.aborted).toBe(false);
    parent.abort();
    expect(guard.signal.aborted).toBe(false);
  });
});
