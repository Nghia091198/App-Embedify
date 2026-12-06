import { describe, expect, it, vi } from 'vitest';
import type { ProductSnapshot } from '@/shared/types/widget';
import {
  buildProductLabelIndex,
  createProductLabelCache,
  PRODUCT_LABEL_TTL_MS,
  PRODUCT_LOOKUP_MAX_IDS,
  type ProductLabelDeps,
  resolveProductLabels,
} from '@/server/widget/tracking/report/productLabels';

const cachedProduct = {
  id: '11',
  title: 'Áo khoác dạ',
  featured_image: 'https://img.test/11.jpg',
  variants: [
    { id: '111', title: 'Size M' },
    { id: '112', title: 'Default Title' },
  ],
};

function snapshot(id: string, title: string): ProductSnapshot {
  return { id, title, featured_image: null, variants: [] } as unknown as ProductSnapshot;
}

function makeDeps(overrides: Partial<ProductLabelDeps> = {}): ProductLabelDeps {
  return {
    listCacheRows: vi.fn(async () => []),
    fetchSnapshots: vi.fn(async () => []),
    cache: createProductLabelCache(),
    now: () => 1_000,
    onFetchError: vi.fn(),
    ...overrides,
  };
}

const args = { orgId: '1', token: 'tok', productIds: ['11'], contentIds: ['5'] };

describe('buildProductLabelIndex', () => {
  it('lấy tên, ảnh, phân loại từ products_cache; bỏ "Default Title"', () => {
    const index = buildProductLabelIndex([{ products_cache: [cachedProduct] }]);
    const label = index.get('11');
    expect(label?.title).toBe('Áo khoác dạ');
    expect(label?.image).toBe('https://img.test/11.jpg');
    expect(label?.variants.get('111')).toBe('Size M');
    expect(label?.variants.has('112')).toBe(false);
  });

  it('bỏ qua dữ liệu hỏng và giữ bản đầu tiên khi trùng id', () => {
    const index = buildProductLabelIndex([
      { products_cache: 'sai' },
      { products_cache: [null, 5, { id: '1' }, { title: 'Không id' }, cachedProduct, { id: '11', title: 'Bản sau' }] },
    ]);
    expect([...index.keys()]).toEqual(['11']);
    expect(index.get('11')?.title).toBe('Áo khoác dạ');
  });

  it('nhận id dạng số', () => {
    expect(buildProductLabelIndex([{ products_cache: [{ id: 7, title: 'Số' }] }]).has('7')).toBe(true);
  });
});

describe('resolveProductLabels', () => {
  it('đủ trong cache của block thì không gọi Haravan', async () => {
    const deps = makeDeps({ listCacheRows: vi.fn(async () => [{ content_type: 'article', content_id: '5', products_cache: [cachedProduct] }]) });
    const labels = await resolveProductLabels(args, deps);
    expect(labels.get('11')?.title).toBe('Áo khoác dạ');
    expect(deps.fetchSnapshots).not.toHaveBeenCalled();
    expect(deps.listCacheRows).toHaveBeenCalledWith('1', ['5']);
  });

  it('thiếu thì gọi Haravan một lần theo lô và nhớ kết quả', async () => {
    const fetchSnapshots = vi.fn(async () => [snapshot('11', 'Từ Haravan')]);
    const deps = makeDeps({ fetchSnapshots });
    expect((await resolveProductLabels(args, deps)).get('11')?.title).toBe('Từ Haravan');
    expect((await resolveProductLabels(args, deps)).get('11')?.title).toBe('Từ Haravan');
    expect(fetchSnapshots).toHaveBeenCalledTimes(1);
    expect(fetchSnapshots).toHaveBeenCalledWith('tok', ['11']);
  });

  it('sản phẩm đã xoá trên Haravan được nhớ là không có, không gọi lại', async () => {
    const fetchSnapshots = vi.fn<ProductLabelDeps['fetchSnapshots']>(async () => []);
    const deps = makeDeps({ fetchSnapshots });
    expect((await resolveProductLabels(args, deps)).has('11')).toBe(false);
    await resolveProductLabels(args, deps);
    expect(fetchSnapshots).toHaveBeenCalledTimes(1);
  });

  it('hết hạn nhớ thì gọi lại', async () => {
    let now = 1_000;
    const fetchSnapshots = vi.fn(async () => [snapshot('11', 'A')]);
    const deps = makeDeps({ fetchSnapshots, now: () => now });
    await resolveProductLabels(args, deps);
    now += PRODUCT_LABEL_TTL_MS + 1;
    await resolveProductLabels(args, deps);
    expect(fetchSnapshots).toHaveBeenCalledTimes(2);
  });

  it('giới hạn số id gọi Haravan mỗi lần', async () => {
    const ids = Array.from({ length: PRODUCT_LOOKUP_MAX_IDS + 10 }, (_, index) => String(index + 1));
    const fetchSnapshots = vi.fn<ProductLabelDeps['fetchSnapshots']>(async () => []);
    await resolveProductLabels({ ...args, productIds: ids }, makeDeps({ fetchSnapshots }));
    expect(fetchSnapshots.mock.calls[0]?.[1]).toHaveLength(PRODUCT_LOOKUP_MAX_IDS);
  });

  it('Haravan lỗi thì ghi nhận lỗi, vẫn trả phần có sẵn và không nhớ lỗi', async () => {
    const onFetchError = vi.fn();
    const fetchSnapshots = vi.fn(async () => {
      throw new Error('haravan down');
    });
    const deps = makeDeps({
      fetchSnapshots,
      onFetchError,
      listCacheRows: vi.fn(async () => [{ content_type: 'article', content_id: '5', products_cache: [cachedProduct] }]),
    });
    const labels = await resolveProductLabels({ ...args, productIds: ['11', '12'] }, deps);
    expect(labels.get('11')?.title).toBe('Áo khoác dạ');
    expect(labels.has('12')).toBe(false);
    expect(onFetchError).toHaveBeenCalledTimes(1);
    await resolveProductLabels({ ...args, productIds: ['12'] }, deps);
    expect(fetchSnapshots).toHaveBeenCalledTimes(2);
  });

  it('không có sản phẩm nào thì không truy vấn gì', async () => {
    const deps = makeDeps();
    expect((await resolveProductLabels({ ...args, productIds: [] }, deps)).size).toBe(0);
    expect(deps.listCacheRows).not.toHaveBeenCalled();
  });
});

describe('createProductLabelCache', () => {
  it('bỏ mục cũ nhất khi đầy', () => {
    const cache = createProductLabelCache(2);
    cache.set('a', { label: null, expiresAt: 10 });
    cache.set('b', { label: null, expiresAt: 10 });
    cache.set('c', { label: null, expiresAt: 10 });
    expect(cache.get('a', 0)).toBeUndefined();
    expect(cache.get('c', 0)).toBeDefined();
  });
});
