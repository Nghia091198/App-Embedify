/**
 * Theo dõi các API outbound (Haravan, accounts, webhook, storefront…) trong bộ nhớ process:
 *  - request nào đang chạy (in-flight), chạy bao lâu
 *  - thống kê theo endpoint: số lần gọi, lỗi, retry, timeout, p50/p95, status gần nhất
 *
 * Dữ liệu reset khi restart process; đủ để debug "API nào đang chậm / đang lỗi" mà không cần APM.
 */

export interface InflightCall {
  id: number;
  service: string;
  method: string;
  endpoint: string;
  startedAt: number;
  attempt: number;
  requestId?: string;
  orgId?: string | null;
}

export interface EndpointStatsSnapshot {
  key: string;
  service: string;
  method: string;
  endpoint: string;
  count: number;
  errors: number;
  retries: number;
  timeouts: number;
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  maxMs: number;
  lastStatus: number | null;
  lastError: string | null;
  lastAt: string | null;
}

interface EndpointStats {
  service: string;
  method: string;
  endpoint: string;
  count: number;
  errors: number;
  retries: number;
  timeouts: number;
  totalMs: number;
  maxMs: number;
  lastStatus: number | null;
  lastError: string | null;
  lastAt: number | null;
  recent: number[];
}

const RECENT_WINDOW = 200;
const MAX_ENDPOINTS = 500;

/** `/com/products/123.json?page=2` → `/com/products/:id.json` để gom thống kê theo route. */
export function normalizeEndpoint(urlOrPath: string): string {
  let path = urlOrPath;
  try {
    const u = new URL(urlOrPath);
    path = u.pathname;
  } catch {
    path = urlOrPath.split('?')[0] ?? urlOrPath;
  }
  return path
    .replace(/\/bot[^/]+/g, '/bot:token')
    .replace(/\/\d+(?=[/.]|$)/g, '/:id')
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=[/.]|$)/gi, '/:uuid');
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)] ?? 0;
}

class ApiMonitor {
  private seq = 0;
  private inflight = new Map<number, InflightCall>();
  private stats = new Map<string, EndpointStats>();

  start(call: Omit<InflightCall, 'id' | 'startedAt'>): number {
    const id = ++this.seq;
    this.inflight.set(id, { ...call, id, startedAt: Date.now() });
    return id;
  }

  updateAttempt(id: number, attempt: number): void {
    const c = this.inflight.get(id);
    if (c) c.attempt = attempt;
  }

  finish(
    id: number,
    result: { status: number; durationMs: number; ok: boolean; retries: number; error?: string | null },
  ): void {
    const call = this.inflight.get(id);
    this.inflight.delete(id);
    if (!call) return;

    const key = `${call.service} ${call.method} ${call.endpoint}`;
    let s = this.stats.get(key);
    if (!s) {
      if (this.stats.size >= MAX_ENDPOINTS) {
        const oldest = this.stats.keys().next().value;
        if (oldest !== undefined) this.stats.delete(oldest);
      }
      s = {
        service: call.service,
        method: call.method,
        endpoint: call.endpoint,
        count: 0,
        errors: 0,
        retries: 0,
        timeouts: 0,
        totalMs: 0,
        maxMs: 0,
        lastStatus: null,
        lastError: null,
        lastAt: null,
        recent: [],
      };
      this.stats.set(key, s);
    }
    s.count += 1;
    s.retries += result.retries;
    s.totalMs += result.durationMs;
    s.maxMs = Math.max(s.maxMs, result.durationMs);
    s.lastStatus = result.status;
    s.lastAt = Date.now();
    if (!result.ok) {
      s.errors += 1;
      s.lastError = result.error ?? `http_${result.status}`;
    }
    if (result.error === 'timeout') s.timeouts += 1;
    s.recent.push(result.durationMs);
    if (s.recent.length > RECENT_WINDOW) s.recent.shift();
  }

  snapshot(): { now: string; inflight: Array<InflightCall & { runningMs: number }>; endpoints: EndpointStatsSnapshot[] } {
    const now = Date.now();
    const inflight = [...this.inflight.values()]
      .map((c) => ({ ...c, runningMs: now - c.startedAt }))
      .sort((a, b) => b.runningMs - a.runningMs);
    const endpoints = [...this.stats.entries()]
      .map(([key, s]) => {
        const sorted = [...s.recent].sort((a, b) => a - b);
        return {
          key,
          service: s.service,
          method: s.method,
          endpoint: s.endpoint,
          count: s.count,
          errors: s.errors,
          retries: s.retries,
          timeouts: s.timeouts,
          avgMs: s.count ? Math.round(s.totalMs / s.count) : 0,
          p50Ms: percentile(sorted, 50),
          p95Ms: percentile(sorted, 95),
          maxMs: s.maxMs,
          lastStatus: s.lastStatus,
          lastError: s.lastError,
          lastAt: s.lastAt ? new Date(s.lastAt).toISOString() : null,
        };
      })
      .sort((a, b) => b.count - a.count);
    return { now: new Date(now).toISOString(), inflight, endpoints };
  }

  reset(): void {
    this.inflight.clear();
    this.stats.clear();
  }
}

export const apiMonitor = new ApiMonitor();
