import { describe, expect, it } from 'vitest';
import { createRateLimiter } from '@/server/lib/rateLimit';

function limiterWithClock(options: { limit: number; windowMs: number; maxKeys?: number }) {
  const clock = { now: 1_000_000 };
  const limiter = createRateLimiter({ ...options, maxKeys: options.maxKeys ?? 100, now: () => clock.now });
  return { limiter, clock };
}

describe('createRateLimiter', () => {
  it('cho phép đúng `limit` lần trong một cửa sổ, lần kế tiếp bị chặn', () => {
    const { limiter } = limiterWithClock({ limit: 3, windowMs: 60_000 });
    expect([1, 2, 3].map(() => limiter.hit('1.1.1.1').allowed)).toEqual([true, true, true]);
    const blocked = limiter.hit('1.1.1.1');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(60);
  });

  it('Retry-After giảm theo thời gian đã trôi trong cửa sổ, tối thiểu 1 giây', () => {
    const { limiter, clock } = limiterWithClock({ limit: 1, windowMs: 60_000 });
    limiter.hit('a');
    clock.now += 45_500;
    expect(limiter.hit('a').retryAfterSeconds).toBe(15);
    clock.now += 14_499;
    expect(limiter.hit('a').retryAfterSeconds).toBe(1);
  });

  it('hết cửa sổ thì đếm lại từ đầu', () => {
    const { limiter, clock } = limiterWithClock({ limit: 1, windowMs: 60_000 });
    limiter.hit('a');
    expect(limiter.hit('a').allowed).toBe(false);
    clock.now += 60_000;
    expect(limiter.hit('a').allowed).toBe(true);
  });

  it('mỗi khoá đếm riêng', () => {
    const { limiter } = limiterWithClock({ limit: 1, windowMs: 60_000 });
    expect(limiter.hit('a').allowed).toBe(true);
    expect(limiter.hit('b').allowed).toBe(true);
    expect(limiter.hit('a').allowed).toBe(false);
    expect(limiter.hit('b').allowed).toBe(false);
  });

  it('bảng đầy: dọn mục hết hạn rồi nhận khoá mới', () => {
    const { limiter, clock } = limiterWithClock({ limit: 1, windowMs: 1_000, maxKeys: 2 });
    limiter.hit('a');
    limiter.hit('b');
    clock.now += 1_000;
    expect(limiter.hit('c').allowed).toBe(true);
    expect(limiter.hit('c').allowed).toBe(false);
  });

  it('bảng đầy mà chưa có mục hết hạn: khoá mới được cho qua (không chặn nhầm), khoá cũ vẫn bị đếm', () => {
    const { limiter } = limiterWithClock({ limit: 1, windowMs: 60_000, maxKeys: 2 });
    limiter.hit('a');
    limiter.hit('b');
    expect(limiter.hit('new').allowed).toBe(true);
    expect(limiter.hit('new').allowed).toBe(true);
    expect(limiter.hit('a').allowed).toBe(false);
  });
});
