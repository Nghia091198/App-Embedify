import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildCatalogStats, getCatalogStats } from '@/server/widget/suggestions/catalogStats';
import { ProductIndexCache } from '@/server/widget/suggestions/productIndexCache';
import { makeIndex, makeProduct } from './fixtures';

const TTL = 10 * 60 * 1000;
let clock = 0;
const cache = (maxTotalProducts = 50_000) => new ProductIndexCache({ ttlMs: TTL, maxTotalProducts, now: () => clock });
const builder = (products = [makeProduct('1', 'A')]) => vi.fn(async () => makeIndex(products, clock));

describe('ProductIndexCache', () => {
  beforeEach(() => {
    clock = 1_000;
  });

  it('dựng một lần rồi dùng lại trong thời hạn', async () => {
    const c = cache();
    const build = builder();
    await c.get('org1', build);
    await c.get('org1', build);
    expect(build).toHaveBeenCalledTimes(1);
  });

  it('hết hạn sau TTL thì dựng lại', async () => {
    const c = cache();
    const build = builder();
    await c.get('org1', build);
    clock += TTL - 1;
    await c.get('org1', build);
    expect(build).toHaveBeenCalledTimes(1);
    clock += 1;
    await c.get('org1', build);
    expect(build).toHaveBeenCalledTimes(2);
  });

  it('hai request đồng thời cho một org chỉ dựng một lần', async () => {
    const c = cache();
    let release: () => void = () => undefined;
    const build = vi.fn(
      () =>
        new Promise<ReturnType<typeof makeIndex>>((resolve) => {
          release = () => resolve(makeIndex([makeProduct('1', 'A')], clock));
        }),
    );
    const first = c.get('org1', build);
    const second = c.get('org1', build);
    release();
    const [a, b] = await Promise.all([first, second]);
    expect(build).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
  });

  it('các org khác nhau dựng riêng', async () => {
    const c = cache();
    const build = builder();
    await Promise.all([c.get('org1', build), c.get('org2', build)]);
    expect(build).toHaveBeenCalledTimes(2);
  });

  it('dựng lỗi: mọi request đang chờ đều nhận lỗi và không lưu chỉ mục', async () => {
    const c = cache();
    let fail: (err: Error) => void = () => undefined;
    const build = vi.fn(() => new Promise<ReturnType<typeof makeIndex>>((_, reject) => (fail = reject)));
    const first = c.get('org1', build);
    const second = c.get('org1', build);
    const assertions = Promise.all([expect(first).rejects.toThrow('boom'), expect(second).rejects.toThrow('boom')]);
    fail(new Error('boom'));
    await assertions;
    expect(build).toHaveBeenCalledTimes(1);
    expect(c.has('org1')).toBe(false);
  });

  it('sau lỗi, lần gọi sau dựng lại từ đầu, không giữ Promise đã lỗi', async () => {
    const c = cache();
    const build = vi.fn(async () => makeIndex([makeProduct('1', 'A')], clock));
    build.mockRejectedValueOnce(new Error('boom'));
    await expect(c.get('org1', build)).rejects.toThrow('boom');
    const index = await c.get('org1', build);
    expect(build).toHaveBeenCalledTimes(2);
    expect(index.products.size).toBe(1);
    expect(c.has('org1')).toBe(true);
  });

  it('upsert cập nhật đúng một mục và không dựng lại', async () => {
    const c = cache();
    const build = builder([makeProduct('1', 'A'), makeProduct('2', 'B')]);
    await c.get('org1', build);
    expect(c.upsert('org1', makeProduct('1', 'A', { price: '200.000 ₫', available: false }))).toBe(true);
    const index = await c.get('org1', build);
    expect(build).toHaveBeenCalledTimes(1);
    expect(index.products.get('1')).toMatchObject({ price: '200.000 ₫', available: false });
    expect(index.products.get('2')?.title).toBe('B');
  });

  it('upsert sản phẩm mới thì thêm vào chỉ mục', async () => {
    const c = cache();
    await c.get('org1', builder());
    c.upsert('org1', makeProduct('9', 'Mới'));
    expect((await c.get('org1', builder())).products.has('9')).toBe(true);
  });

  it('upsert khi chưa có chỉ mục thì không làm gì', () => {
    const c = cache();
    expect(c.upsert('org1', makeProduct('9', 'Mới'))).toBe(false);
    expect(c.has('org1')).toBe(false);
  });

  it('upsert chỉ ảnh hưởng đúng org', async () => {
    const c = cache();
    await c.get('org1', builder());
    await c.get('org2', builder());
    c.upsert('org1', makeProduct('9', 'Mới'));
    expect((await c.get('org2', builder())).products.has('9')).toBe(false);
  });

  it('remove xoá đúng một mục', async () => {
    const c = cache();
    const build = builder([makeProduct('1', 'A'), makeProduct('2', 'B')]);
    await c.get('org1', build);
    expect(c.remove('org1', '1')).toBe(true);
    const index = await c.get('org1', build);
    expect([...index.products.keys()]).toEqual(['2']);
    expect(build).toHaveBeenCalledTimes(1);
    expect(c.remove('org9', '1')).toBe(false);
  });

  it('invalidate xoá chỉ mục của đúng org', async () => {
    const c = cache();
    await c.get('org1', builder());
    await c.get('org2', builder());
    c.invalidate('org1');
    expect(c.has('org1')).toBe(false);
    expect(c.has('org2')).toBe(true);
  });

  it('upsert / remove không kéo dài thời hạn của chỉ mục', async () => {
    const c = cache();
    const build = builder();
    await c.get('org1', build);
    clock += TTL - 10;
    c.upsert('org1', makeProduct('2', 'B'));
    clock += 10;
    await c.get('org1', build);
    expect(build).toHaveBeenCalledTimes(2);
  });

  it('thay đổi đến trong lúc đang dựng được áp dụng vào chỉ mục vừa dựng', async () => {
    const c = cache();
    let release: () => void = () => undefined;
    const build = vi.fn(
      () =>
        new Promise<ReturnType<typeof makeIndex>>((resolve) => {
          release = () => resolve(makeIndex([makeProduct('1', 'A'), makeProduct('2', 'B')], clock));
        }),
    );
    const pending = c.get('org1', build);
    c.upsert('org1', makeProduct('3', 'C'));
    c.remove('org1', '2');
    release();
    const index = await pending;
    expect([...index.products.keys()].sort()).toEqual(['1', '3']);
  });

  it('invalidate trong lúc đang dựng thì không lưu kết quả', async () => {
    const c = cache();
    let release: () => void = () => undefined;
    const build = vi.fn(
      () =>
        new Promise<ReturnType<typeof makeIndex>>((resolve) => {
          release = () => resolve(makeIndex([makeProduct('1', 'A')], clock));
        }),
    );
    const pending = c.get('org1', build);
    c.invalidate('org1');
    release();
    await pending;
    expect(c.has('org1')).toBe(false);
  });

  describe('giới hạn theo tổng số sản phẩm', () => {
    const many = (count: number, prefix: string) => Array.from({ length: count }, (_, i) => makeProduct(`${prefix}${i}`, `SP ${i}`));

    it('vượt tổng thì bỏ org ít dùng nhất trước', async () => {
      const c = cache(10);
      await c.get('a', builder(many(4, 'a')));
      await c.get('b', builder(many(4, 'b')));
      await c.get('a', builder(many(4, 'a')));
      await c.get('c', builder(many(4, 'c')));
      expect(c.cachedOrgIds().sort()).toEqual(['a', 'c']);
      expect(c.totalProducts()).toBe(8);
    });

    it('không bỏ chỉ mục vừa dựng dù một mình vượt giới hạn', async () => {
      const c = cache(3);
      await c.get('a', builder(many(2, 'a')));
      await c.get('big', builder(many(10, 'x')));
      expect(c.cachedOrgIds()).toEqual(['big']);
    });

    it('upsert làm vượt tổng thì cũng bỏ org ít dùng nhất', async () => {
      const c = cache(5);
      await c.get('a', builder(many(2, 'a')));
      await c.get('b', builder(many(3, 'b')));
      await c.get('b', builder());
      c.upsert('b', makeProduct('new', 'Mới'));
      expect(c.cachedOrgIds()).toEqual(['b']);
    });
  });
});

describe('thống kê catalog trong chỉ mục', () => {
  beforeEach(() => {
    clock = 1_000;
  });

  const withStats = async (c: ProductIndexCache) => {
    const index = await c.get('org1', builder([makeProduct('1', 'Son lì', { tags: ['hot'] }), makeProduct('2', 'Áo thun')]));
    index.stats = buildCatalogStats(index.products.values());
    return index;
  };

  it('upsert chỉ đổi giá, tồn kho, ảnh: giữ nguyên thống kê', async () => {
    const c = cache();
    const index = await withStats(c);
    const stats = index.stats;
    c.upsert('org1', makeProduct('1', 'Son lì', { tags: ['hot'], price: '300.000 ₫', available: false, thumbnail: 'x.jpg' }));
    expect(index.stats).toBe(stats);
  });

  it('upsert đổi tên, loại, tag hoặc thương hiệu: đánh dấu thống kê cũ để tính lại', async () => {
    const changes = [{ title: 'Son kem' }, { productType: 'Son' }, { tags: ['new'] }, { vendor: 'Velvet' }];
    for (const change of changes) {
      const c = cache();
      const index = await withStats(c);
      c.upsert('org1', makeProduct('1', change.title ?? 'Son lì', { tags: change.tags ?? ['hot'], productType: change.productType ?? null, vendor: change.vendor ?? null }));
      expect(index.stats).toBeNull();
      expect(getCatalogStats(index).productCount).toBe(2);
    }
  });

  it('upsert sản phẩm mới và remove đều đánh dấu thống kê cũ; remove id không có thì giữ', async () => {
    const c = cache();
    const index = await withStats(c);
    c.upsert('org1', makeProduct('3', 'Mũ'));
    expect(index.stats).toBeNull();
    expect(getCatalogStats(index).productCount).toBe(3);
    c.remove('org1', '3');
    expect(index.stats).toBeNull();
    const kept = getCatalogStats(index);
    c.remove('org1', 'khong-co');
    expect(index.stats).toBe(kept);
  });

  it('thay đổi đến trong lúc dựng cũng đánh dấu thống kê cũ của chỉ mục vừa dựng', async () => {
    const c = cache();
    let release: () => void = () => undefined;
    const build = vi.fn(
      () =>
        new Promise<ReturnType<typeof makeIndex>>((resolve) => {
          release = () => resolve({ ...makeIndex([makeProduct('1', 'A')], clock), stats: buildCatalogStats([makeProduct('1', 'A')]) });
        }),
    );
    const pending = c.get('org1', build);
    c.upsert('org1', makeProduct('2', 'B'));
    release();
    const index = await pending;
    expect(index.stats).toBeNull();
    expect(getCatalogStats(index).productCount).toBe(2);
  });
});

describe('ProductIndexCache.lookup: không bắt người dùng chờ dựng chỉ mục', () => {
  const REFRESH_AFTER = 60 * 60 * 1000;
  const EXPIRE_AFTER = 24 * 60 * 60 * 1000;
  const swrCache = () => new ProductIndexCache({ ttlMs: EXPIRE_AFTER, refreshAfterMs: REFRESH_AFTER, maxTotalProducts: 50_000, now: () => clock });

  beforeEach(() => {
    clock = 1_000;
  });

  it('dựng xong trong thời gian chờ thì trả chỉ mục luôn', async () => {
    const c = swrCache();
    const index = await c.lookup('org1', builder(), 50);
    expect(index?.products.has('1')).toBe(true);
  });

  it('dựng lâu hơn thời gian chờ: trả null (đang chuẩn bị), dựng tiếp ở nền, lần sau có chỉ mục', async () => {
    const c = swrCache();
    let finish: () => void = () => undefined;
    const build = vi.fn(() => new Promise<ReturnType<typeof makeIndex>>((resolve) => (finish = () => resolve(makeIndex([makeProduct('1', 'A')], clock)))));
    expect(await c.lookup('org1', build, 10)).toBeNull();
    expect(c.isBuilding('org1')).toBe(true);
    expect(await c.lookup('org1', build, 10)).toBeNull();
    expect(build).toHaveBeenCalledTimes(1);
    finish();
    await vi.waitFor(() => expect(c.isBuilding('org1')).toBe(false));
    expect((await c.lookup('org1', build, 10))?.products.has('1')).toBe(true);
    expect(build).toHaveBeenCalledTimes(1);
  });

  it('chỉ mục quá hạn làm mới: trả ngay bản cũ, dựng lại một lần ở nền', async () => {
    const c = swrCache();
    const build = builder([makeProduct('1', 'Cũ')]);
    await c.lookup('org1', build, 50);
    clock += REFRESH_AFTER;
    let finish: () => void = () => undefined;
    const rebuild = vi.fn(() => new Promise<ReturnType<typeof makeIndex>>((resolve) => (finish = () => resolve(makeIndex([makeProduct('2', 'Mới')], clock)))));
    const stale = await c.lookup('org1', rebuild, 50);
    expect(stale?.products.has('1')).toBe(true);
    await c.lookup('org1', rebuild, 50);
    expect(rebuild).toHaveBeenCalledTimes(1);
    finish();
    await vi.waitFor(() => expect(c.isBuilding('org1')).toBe(false));
    expect((await c.lookup('org1', rebuild, 50))?.products.has('2')).toBe(true);
  });

  it('chưa tới hạn làm mới thì không dựng lại', async () => {
    const c = swrCache();
    const build = builder();
    await c.lookup('org1', build, 50);
    clock += REFRESH_AFTER - 1;
    await c.lookup('org1', build, 50);
    expect(build).toHaveBeenCalledTimes(1);
  });

  it('hết hạn hẳn thì không dùng bản cũ nữa', async () => {
    const c = swrCache();
    await c.lookup('org1', builder(), 50);
    clock += EXPIRE_AFTER;
    const never = vi.fn(() => new Promise<ReturnType<typeof makeIndex>>(() => undefined));
    expect(await c.lookup('org1', never, 10)).toBeNull();
  });

  it('dựng lỗi trong thời gian chờ thì ném lỗi ngay', async () => {
    const c = swrCache();
    await expect(c.lookup('org1', vi.fn(async () => Promise.reject(new Error('boom'))), 50)).rejects.toThrow('boom');
    expect(c.has('org1')).toBe(false);
  });

  it('dựng lỗi sau thời gian chờ: lần hỏi kế tiếp nhận lỗi một lần, lần sau nữa dựng lại', async () => {
    const c = swrCache();
    let fail: () => void = () => undefined;
    const build = vi.fn(() => new Promise<ReturnType<typeof makeIndex>>((_resolve, reject) => (fail = () => reject(new Error('haravan down')))));
    expect(await c.lookup('org1', build, 10)).toBeNull();
    fail();
    await vi.waitFor(() => expect(c.isBuilding('org1')).toBe(false));
    await expect(c.lookup('org1', build, 10)).rejects.toThrow('haravan down');
    const ok = builder();
    expect((await c.lookup('org1', ok, 50))?.products.has('1')).toBe(true);
  });
});
