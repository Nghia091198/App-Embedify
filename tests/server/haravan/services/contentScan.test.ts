import { describe, expect, it, vi } from 'vitest';
import { CONTENT_SCAN_BATCH_SIZE, CONTENT_SCAN_MAX_API_PAGES } from '@/shared/constants/contentList';
import { scanForPage, type ScanBatch } from '@/server/haravan/services/contentScan';

function batchOf(start: number, count: number): ScanBatch<number> {
  return { items: Array.from({ length: count }, (_, i) => start + i), rawCount: count };
}

function fullBatchFetcher() {
  return vi.fn(async (apiPage: number) => batchOf((apiPage - 1) * CONTENT_SCAN_BATCH_SIZE, CONTENT_SCAN_BATCH_SIZE));
}

describe('scanForPage', () => {
  it('đủ phần tử thì dừng sớm và has_more = true', async () => {
    const fetchBatch = fullBatchFetcher();
    const result = await scanForPage({ fetchBatch, accept: () => true, page: 1, limit: 20 });
    expect(fetchBatch).toHaveBeenCalledTimes(1);
    expect(result.items).toHaveLength(20);
    expect(result.has_more).toBe(true);
    expect(result.truncated).toBe(false);
    expect(result.scanned).toBe(CONTENT_SCAN_BATCH_SIZE);
  });

  it('lọc bằng accept và lấy đúng trang yêu cầu', async () => {
    const fetchBatch = fullBatchFetcher();
    const result = await scanForPage({ fetchBatch, accept: (n) => n % 2 === 0, page: 2, limit: 10 });
    expect(result.items).toEqual([20, 22, 24, 26, 28, 30, 32, 34, 36, 38]);
    expect(result.has_more).toBe(true);
  });

  it('hết dữ liệu thì has_more = false và không bị cắt', async () => {
    const fetchBatch = vi.fn(async (apiPage: number) => (apiPage === 1 ? batchOf(0, 7) : batchOf(0, 0)));
    const result = await scanForPage({ fetchBatch, accept: () => true, page: 1, limit: 20 });
    expect(result.items).toHaveLength(7);
    expect(result.has_more).toBe(false);
    expect(result.truncated).toBe(false);
    expect(fetchBatch).toHaveBeenCalledTimes(1);
  });

  it('trang vượt quá dữ liệu trả danh sách rỗng', async () => {
    const fetchBatch = vi.fn(async () => batchOf(0, 5));
    const result = await scanForPage({ fetchBatch, accept: () => true, page: 4, limit: 20 });
    expect(result.items).toEqual([]);
    expect(result.has_more).toBe(false);
  });

  it('chạm giới hạn trang khi chưa hết dữ liệu và chưa đủ thì truncated, has_more = false', async () => {
    const fetchBatch = fullBatchFetcher();
    const result = await scanForPage({ fetchBatch, accept: () => false, page: 1, limit: 20 });
    expect(fetchBatch).toHaveBeenCalledTimes(CONTENT_SCAN_MAX_API_PAGES);
    expect(result.truncated).toBe(true);
    expect(result.has_more).toBe(false);
    expect(result.items).toEqual([]);
    expect(result.scanned).toBe(CONTENT_SCAN_MAX_API_PAGES * CONTENT_SCAN_BATCH_SIZE);
  });

  it('chạm giới hạn nhưng đã đủ phần tử thì không truncated', async () => {
    const fetchBatch = fullBatchFetcher();
    const result = await scanForPage({
      fetchBatch,
      accept: (n) => n === CONTENT_SCAN_MAX_API_PAGES * CONTENT_SCAN_BATCH_SIZE - 1 || n < 20,
      page: 1,
      limit: 20,
    });
    expect(result.truncated).toBe(false);
    expect(result.has_more).toBe(true);
  });

  it('trang cuối đúng giới hạn nhưng hết dữ liệu thì không truncated', async () => {
    const fetchBatch = vi.fn(async (apiPage: number) =>
      apiPage < CONTENT_SCAN_MAX_API_PAGES ? batchOf(0, CONTENT_SCAN_BATCH_SIZE) : batchOf(0, 3),
    );
    const result = await scanForPage({ fetchBatch, accept: () => false, page: 1, limit: 20 });
    expect(fetchBatch).toHaveBeenCalledTimes(CONTENT_SCAN_MAX_API_PAGES);
    expect(result.truncated).toBe(false);
  });
});
