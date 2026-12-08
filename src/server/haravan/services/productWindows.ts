import { logger } from '../../lib/logger.js';
import { createOmniClient, type OmniQuery, type OmniResult } from '../api/client.js';
import type { HrvProduct } from '../types/index.js';

export const HTTP_UNPROCESSABLE = 422;
/** Haravan cắt mọi trang /products.json về tối đa 50 sản phẩm, kể cả khi gửi limit lớn hơn. */
export const HARAVAN_MAX_PRODUCT_PAGE = 50;
const CATALOG_START_MS = Date.parse('2000-01-01T00:00:00.000Z');
const CATALOG_END_PADDING_MS = 365 * 24 * 60 * 60 * 1000;
const SMALLEST_WINDOW_MS = 1000;
const LOCATE_CALL_BUDGET = 160;
const BROKEN_WINDOWS_TTL_MS = 30 * 60 * 1000;

export interface CreatedWindow {
  min: number;
  max: number;
}

type Omni = ReturnType<typeof createOmniClient>;

/**
 * Haravan cho mỗi shop một "xô" ~80 lượt gọi, rò ~4 lượt/giây: dùng phần xô cho các lượt đầu,
 * sau đó nghỉ giữa các lượt để tránh 429. Quá hạn thì bỏ để request của merchant không treo lâu.
 */
export interface LocateLimits {
  burstCalls: number;
  pauseMs: number;
  deadlineMs: number;
}

export const DEFAULT_LOCATE_LIMITS: LocateLimits = { burstCalls: 40, pauseMs: 250, deadlineMs: 15_000 };

interface CachedBrokenWindows {
  windows: CreatedWindow[];
  expiresAt: number;
}

const brokenWindowsByToken = new Map<string, CachedBrokenWindows>();

class LocateAborted extends Error {
  constructor(readonly reason: string) {
    super(reason);
  }
}

export function windowQuery(window: CreatedWindow): OmniQuery {
  return {
    created_at_min: new Date(window.min).toISOString(),
    created_at_max: new Date(window.max).toISOString(),
  };
}

export function listableWindows(broken: readonly CreatedWindow[], whole: CreatedWindow): CreatedWindow[] {
  const out: CreatedWindow[] = [];
  let start = whole.min;
  for (const b of [...broken].sort((x, y) => x.min - y.min)) {
    if (b.min > start) out.push({ min: start, max: b.min - 1 });
    start = Math.max(start, b.max + 1);
  }
  if (start <= whole.max) out.push({ min: start, max: whole.max });
  return out;
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function locateBrokenWindows(omni: Omni, whole: CreatedWindow, limits: LocateLimits): Promise<CreatedWindow[] | null> {
  let calls = 0;
  const deadline = Date.now() + limits.deadlineMs;
  const spend = async () => {
    calls += 1;
    if (calls > LOCATE_CALL_BUDGET) throw new LocateAborted('call_budget');
    if (calls > limits.burstCalls && limits.pauseMs > 0) await pause(limits.pauseMs);
    if (Date.now() > deadline) throw new LocateAborted('deadline');
  };
  const visit = async (window: CreatedWindow): Promise<CreatedWindow[]> => {
    await spend();
    const counted = await omni.products.count(windowQuery(window));
    if (!counted.ok || typeof counted.data !== 'number') throw new LocateAborted(`count_${counted.status}`);
    if (counted.data === 0) return [];
    await spend();
    const listed = await omni.products.list({ ...windowQuery(window), limit: 1, fields: 'id' });
    if (listed.ok) return [];
    if (listed.status !== HTTP_UNPROCESSABLE) throw new LocateAborted(`list_${listed.status}`);
    if (counted.data === 1 || window.max - window.min <= SMALLEST_WINDOW_MS) return [window];
    const mid = Math.floor((window.min + window.max) / 2);
    return [...(await visit({ min: window.min, max: mid })), ...(await visit({ min: mid + 1, max: window.max }))];
  };
  try {
    const broken = await visit(whole);
    logger.warn('haravan products: broken products isolated by created_at window', {
      broken_windows: broken.map(windowQuery),
      calls,
    });
    return broken;
  } catch (err) {
    if (!(err instanceof LocateAborted)) throw err;
    logger.warn('haravan products: could not isolate broken products', { calls, reason: err.reason });
    return null;
  }
}

async function brokenWindowsFor(
  accessToken: string,
  omni: Omni,
  whole: CreatedWindow,
  limits: LocateLimits,
): Promise<CreatedWindow[] | null> {
  const cached = brokenWindowsByToken.get(accessToken);
  if (cached && cached.expiresAt > Date.now()) return cached.windows;
  const located = await locateBrokenWindows(omni, whole, limits);
  if (located) brokenWindowsByToken.set(accessToken, { windows: located, expiresAt: Date.now() + BROKEN_WINDOWS_TTL_MS });
  return located;
}

export function forgetBrokenProductWindows(): void {
  brokenWindowsByToken.clear();
}

function okResult(items: HrvProduct[]): OmniResult<HrvProduct[]> {
  return { ok: true, status: 200, data: items, envelope: null, rawText: '', error: null, hint: '' };
}

/**
 * Haravan trả 422 cho MỌI trang /products.json nếu catalog có một sản phẩm hỏng dữ liệu (vd. 0 variant),
 * kể cả khi sản phẩm đó không nằm trong trang được hỏi. Khoanh sản phẩm hỏng theo created_at rồi đọc phần còn lại.
 */
export async function listProductsAroundBroken(
  accessToken: string,
  query: OmniQuery,
  limits: LocateLimits = DEFAULT_LOCATE_LIMITS,
): Promise<OmniResult<HrvProduct[]> | null> {
  const omni = createOmniClient(accessToken);
  const whole: CreatedWindow = { min: CATALOG_START_MS, max: Date.now() + CATALOG_END_PADDING_MS };
  const broken = await brokenWindowsFor(accessToken, omni, whole, limits);
  if (!broken || broken.length === 0) return null;

  const { page, limit, fields, ...filter } = query;
  const pageSize = Math.max(1, Number(limit) || HARAVAN_MAX_PRODUCT_PAGE);
  const windowPageSize = Math.min(pageSize, HARAVAN_MAX_PRODUCT_PAGE);
  let skip = (Math.max(1, Number(page) || 1) - 1) * pageSize;
  const items: HrvProduct[] = [];

  for (const window of listableWindows(broken, whole)) {
    if (items.length >= pageSize) break;
    const counted = await omni.products.count({ ...filter, ...windowQuery(window) });
    if (!counted.ok || typeof counted.data !== 'number') return null;
    if (skip >= counted.data) {
      skip -= counted.data;
      continue;
    }
    let windowPage = Math.floor(skip / windowPageSize) + 1;
    let offset = skip % windowPageSize;
    skip = 0;
    while (items.length < pageSize) {
      const r = await omni.products.list({ ...filter, fields, ...windowQuery(window), page: windowPage, limit: windowPageSize });
      if (!r.ok || !Array.isArray(r.data)) return null;
      items.push(...r.data.slice(offset, offset + pageSize - items.length));
      if (r.data.length < windowPageSize) break;
      offset = 0;
      windowPage += 1;
    }
  }
  return okResult(items);
}
