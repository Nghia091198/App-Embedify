import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cachedContentTotals, clearContentTotalsCache, CONTENT_TOTALS_TTL_MS } from '@/server/widget/contents/contentTotalsCache';

const TOTALS = { article: 23, page: 9, product: 21_400 };

describe('cachedContentTotals', () => {
  let clock = 0;
  const now = () => clock;

  beforeEach(() => {
    clock = 1_000;
    clearContentTotalsCache();
  });

  it('trong 5 phút dùng lại kết quả, quá 5 phút thì đếm lại', async () => {
    const load = vi.fn(async () => TOTALS);
    await cachedContentTotals('org1', load, now);
    clock += CONTENT_TOTALS_TTL_MS - 1;
    expect(await cachedContentTotals('org1', load, now)).toEqual(TOTALS);
    expect(load).toHaveBeenCalledTimes(1);
    clock += 1;
    await cachedContentTotals('org1', load, now);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('hai request cùng lúc chỉ đếm một lần', async () => {
    const load = vi.fn(async () => TOTALS);
    await Promise.all([cachedContentTotals('org1', load, now), cachedContentTotals('org1', load, now)]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('mỗi shop nhớ riêng', async () => {
    const load = vi.fn(async () => TOTALS);
    await cachedContentTotals('org1', load, now);
    await cachedContentTotals('org2', load, now);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('lỗi thì không nhớ và ném lại lỗi', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue(TOTALS);
    await expect(cachedContentTotals('org1', load, now)).rejects.toThrow('down');
    expect(await cachedContentTotals('org1', load, now)).toEqual(TOTALS);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
