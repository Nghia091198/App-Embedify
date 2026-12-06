interface CounterWindow {
  start: number;
  count: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  hit(key: string): RateLimitResult;
}

interface RateLimiterOptions {
  limit: number;
  windowMs: number;
  maxKeys: number;
  now?: () => number;
}

export function createRateLimiter({ limit, windowMs, maxKeys, now = Date.now }: RateLimiterOptions): RateLimiter {
  const windows = new Map<string, CounterWindow>();

  function sweepExpired(at: number): void {
    for (const [key, win] of windows) {
      if (at - win.start >= windowMs) windows.delete(key);
    }
  }

  return {
    hit(key) {
      const at = now();
      const current = windows.get(key);
      if (!current || at - current.start >= windowMs) {
        if (!current && windows.size >= maxKeys) {
          sweepExpired(at);
          if (windows.size >= maxKeys) return { allowed: true, retryAfterSeconds: 0 };
        }
        windows.set(key, { start: at, count: 1 });
        return { allowed: true, retryAfterSeconds: 0 };
      }
      current.count += 1;
      if (current.count <= limit) return { allowed: true, retryAfterSeconds: 0 };
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((current.start + windowMs - at) / 1000)) };
    },
  };
}
