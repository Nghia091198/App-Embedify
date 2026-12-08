import { beforeEach, describe, expect, it, vi } from 'vitest';

type Query = Record<string, unknown>;
interface FakeProduct {
  id: number;
  created_at: number;
  broken?: boolean;
  collection?: string;
}

const omni = vi.hoisted(() => ({ products: { list: vi.fn(), count: vi.fn() } }));
vi.mock('@/server/haravan/api/client.js', () => ({ createOmniClient: () => omni }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import {
  forgetBrokenProductWindows,
  HARAVAN_MAX_PRODUCT_PAGE,
  listableWindows,
  listProductsAroundBroken as listAroundBrokenWithLimits,
} from '@/server/haravan/services/productWindows';

const FAST = { burstCalls: 0, pauseMs: 0, deadlineMs: 60_000 };
const listProductsAroundBroken = (token: string, query: Query) => listAroundBrokenWithLimits(token, query as never, FAST);

const DAY = 24 * 60 * 60 * 1000;
const BASE = Date.parse('2026-01-01T00:00:00.000Z');

function inQuery(p: FakeProduct, q: Query): boolean {
  const min = q.created_at_min ? Date.parse(String(q.created_at_min)) : -Infinity;
  const max = q.created_at_max ? Date.parse(String(q.created_at_max)) : Infinity;
  if (q.collection_id !== undefined && p.collection !== q.collection_id) return false;
  return p.created_at >= min && p.created_at <= max;
}

function serveCatalog(catalog: FakeProduct[]): void {
  omni.products.count.mockImplementation(async (q: Query) => ({ ok: true, status: 200, data: catalog.filter((p) => inQuery(p, q)).length }));
  omni.products.list.mockImplementation(async (q: Query) => {
    const matched = catalog.filter((p) => inQuery(p, q)).sort((a, b) => a.created_at - b.created_at);
    if (matched.some((p) => p.broken)) return { ok: false, status: 422, error: 'http', data: null };
    const size = Math.min(Number(q.limit ?? HARAVAN_MAX_PRODUCT_PAGE), HARAVAN_MAX_PRODUCT_PAGE);
    const page = Number(q.page ?? 1);
    return { ok: true, status: 200, data: matched.slice((page - 1) * size, page * size).map((p) => ({ id: p.id })) };
  });
}

function catalogWithBroken(total: number, brokenIndexes: number[]): FakeProduct[] {
  return Array.from({ length: total }, (_, i) => ({
    id: i + 1,
    created_at: BASE + i * DAY,
    broken: brokenIndexes.includes(i),
    collection: i % 2 === 0 ? 'even' : 'odd',
  }));
}

async function readAllPages(query: Query, pageSize: number): Promise<number[]> {
  const ids: number[] = [];
  for (let page = 1; page < 100; page += 1) {
    const r = await listProductsAroundBroken('tok', { ...query, page, limit: pageSize });
    const batch = (r?.data ?? []).map((p) => Number(p.id));
    ids.push(...batch);
    if (batch.length < pageSize) break;
  }
  return ids;
}

describe('đọc danh sách sản phẩm vòng qua sản phẩm hỏng dữ liệu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    forgetBrokenProductWindows();
  });

  it('một sản phẩm hỏng ở giữa catalog: mọi sản phẩm còn lại đều đọc được, đúng một lần', async () => {
    const catalog = catalogWithBroken(130, [70]);
    serveCatalog(catalog);
    const ids = await readAllPages({ fields: 'id' }, 20);
    const expected = catalog.filter((p) => !p.broken).map((p) => p.id);
    expect([...ids].sort((a, b) => a - b)).toEqual(expected);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('nhiều sản phẩm hỏng, cỡ trang lớn hơn giới hạn 50 của Haravan: vẫn đủ và không trùng', async () => {
    const catalog = catalogWithBroken(240, [0, 99, 239]);
    serveCatalog(catalog);
    const ids = await readAllPages({}, 80);
    expect(ids).toHaveLength(237);
    expect(new Set(ids).size).toBe(237);
    expect(ids).not.toContain(1);
    expect(ids).not.toContain(100);
    expect(ids).not.toContain(240);
  });

  it('lọc theo nhóm sản phẩm: chỉ trả sản phẩm của nhóm đó', async () => {
    const catalog = catalogWithBroken(60, [31]);
    serveCatalog(catalog);
    const ids = await readAllPages({ collection_id: 'odd' }, 10);
    expect(ids.sort((a, b) => a - b)).toEqual(catalog.filter((p) => p.collection === 'odd' && !p.broken).map((p) => p.id));
  });

  it('khoanh sản phẩm hỏng một lần, các trang sau dùng lại kết quả', async () => {
    serveCatalog(catalogWithBroken(100, [50]));
    await listProductsAroundBroken('tok', { page: 1, limit: 20 });
    const listCallsAfterFirst = omni.products.list.mock.calls.length;
    await listProductsAroundBroken('tok', { page: 2, limit: 20 });
    expect(omni.products.list.mock.calls.length - listCallsAfterFirst).toBeLessThanOrEqual(2);
  });

  it('Haravan lỗi khác (429) khi đang khoanh: bỏ cuộc, trả null để giữ lỗi gốc', async () => {
    serveCatalog(catalogWithBroken(100, [50]));
    omni.products.count.mockResolvedValue({ ok: false, status: 429, error: 'rate_limit', data: null });
    expect(await listProductsAroundBroken('tok', { page: 1, limit: 20 })).toBeNull();
  });

  it('khoanh vùng quá hạn: bỏ cuộc, trả null và không ghi nhớ kết quả dở', async () => {
    serveCatalog(catalogWithBroken(100, [50]));
    expect(await listAroundBrokenWithLimits('tok', { page: 1, limit: 20 }, { burstCalls: 0, pauseMs: 5, deadlineMs: 20 })).toBeNull();
    expect(await listProductsAroundBroken('tok', { page: 1, limit: 20 })).not.toBeNull();
  });

  it('các lượt đầu gọi liền, vượt phần cho phép thì nghỉ giữa các lượt', async () => {
    serveCatalog(catalogWithBroken(40, [20]));
    const started = Date.now();
    await listAroundBrokenWithLimits('tok', { page: 1, limit: 20 }, { burstCalls: 10, pauseMs: 10, deadlineMs: 60_000 });
    const locateCalls = omni.products.count.mock.calls.length + omni.products.list.mock.calls.length;
    expect(locateCalls).toBeGreaterThan(10);
    expect(Date.now() - started).toBeGreaterThanOrEqual((locateCalls - 16) * 10);
  });

  it('không tìm thấy sản phẩm hỏng nào: trả null', async () => {
    serveCatalog(catalogWithBroken(30, []));
    expect(await listProductsAroundBroken('tok', { page: 1, limit: 20 })).toBeNull();
  });
});

describe('listableWindows', () => {
  it('trừ các khoảng hỏng khỏi toàn khoảng, giữ thứ tự', () => {
    expect(listableWindows([{ min: 50, max: 60 }, { min: 10, max: 20 }], { min: 0, max: 100 })).toEqual([
      { min: 0, max: 9 },
      { min: 21, max: 49 },
      { min: 61, max: 100 },
    ]);
  });

  it('khoảng hỏng chạm hai đầu: không sinh khoảng rỗng', () => {
    expect(listableWindows([{ min: 0, max: 10 }, { min: 90, max: 100 }], { min: 0, max: 100 })).toEqual([{ min: 11, max: 89 }]);
  });
});
