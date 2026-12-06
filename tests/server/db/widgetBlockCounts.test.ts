import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getSupabaseAdmin } = vi.hoisted(() => ({ getSupabaseAdmin: vi.fn() }));
vi.mock('@/server/db/client.js', () => ({ getSupabaseAdmin }));

import { countBlocksByContentIds, NO_BLOCK_STATS, summarizeBlockStats } from '@/server/db/widgetBlockCounts';

const inStock = { id: '1', available: true };
const soldOut = { id: '2', available: false };

describe('summarizeBlockStats', () => {
  it('cộng số block, số sản phẩm và số sản phẩm hết hàng theo nội dung', () => {
    const stats = summarizeBlockStats([
      { content_id: 10, product_ids: ['1', '2', '3'], products_cache: [inStock, soldOut, soldOut] },
      { content_id: '10', product_ids: ['4'], products_cache: [inStock] },
      { content_id: 11, product_ids: ['5', '6'], products_cache: [soldOut, soldOut] },
    ]);
    expect(stats.get('10')).toEqual({ block_count: 2, product_count: 4, out_of_stock_count: 2 });
    expect(stats.get('11')).toEqual({ block_count: 1, product_count: 2, out_of_stock_count: 2 });
    expect(stats.size).toBe(2);
  });

  it('block rỗng vẫn tính 1 block, 0 sản phẩm', () => {
    const stats = summarizeBlockStats([{ content_id: 1, product_ids: [], products_cache: [] }]);
    expect(stats.get('1')).toEqual({ block_count: 1, product_count: 0, out_of_stock_count: 0 });
  });

  it('chỉ available === false mới là hết hàng; thiếu trường coi như còn hàng', () => {
    const stats = summarizeBlockStats([
      { content_id: 1, product_ids: ['a', 'b', 'c'], products_cache: [{ id: 'a' }, { id: 'b', available: null }, { id: 'c', available: false }] },
    ]);
    expect(stats.get('1')?.out_of_stock_count).toBe(1);
  });

  it('dữ liệu sai kiểu không làm hỏng: null, chuỗi JSON, JSON hỏng, phần tử không phải object', () => {
    const stats = summarizeBlockStats([
      { content_id: 1, product_ids: null, products_cache: null },
      { content_id: 2, product_ids: '["1","2"]', products_cache: JSON.stringify([soldOut, 5, null, 'x']) },
      { content_id: 3, product_ids: '{oops', products_cache: '{oops' },
      { content_id: 4, product_ids: { a: 1 }, products_cache: 'chuỗi' },
    ]);
    expect(stats.get('1')).toEqual({ block_count: 1, product_count: 0, out_of_stock_count: 0 });
    expect(stats.get('2')).toEqual({ block_count: 1, product_count: 2, out_of_stock_count: 1 });
    expect(stats.get('3')).toEqual({ block_count: 1, product_count: 0, out_of_stock_count: 0 });
    expect(stats.get('4')).toEqual({ block_count: 1, product_count: 0, out_of_stock_count: 0 });
  });

  it('không có dòng nào thì Map rỗng', () => {
    expect(summarizeBlockStats([]).size).toBe(0);
  });

  it('NO_BLOCK_STATS toàn số 0', () => {
    expect(NO_BLOCK_STATS).toEqual({ block_count: 0, product_count: 0, out_of_stock_count: 0 });
  });
});

function queryChain(result: { data: unknown; error: unknown }) {
  const chain = {
    from: vi.fn(() => chain),
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    in: vi.fn(() => chain),
    is: vi.fn(async () => result),
  };
  return chain;
}

describe('countBlocksByContentIds', () => {
  beforeEach(() => vi.clearAllMocks());

  it('danh sách id rỗng thì không truy vấn', async () => {
    const stats = await countBlocksByContentIds('org1', 'article', []);
    expect(stats.size).toBe(0);
    expect(getSupabaseAdmin).not.toHaveBeenCalled();
  });

  it('một truy vấn duy nhất lấy cả số sản phẩm và cache để tính hết hàng', async () => {
    const chain = queryChain({
      data: [
        { content_id: 7, product_ids: ['1', '2'], products_cache: [inStock, soldOut] },
        { content_id: 7, product_ids: ['3'], products_cache: [soldOut] },
      ],
      error: null,
    });
    getSupabaseAdmin.mockReturnValue(chain);

    const stats = await countBlocksByContentIds('org1', 'product', ['7', '8']);

    expect(chain.from).toHaveBeenCalledTimes(1);
    expect(chain.from).toHaveBeenCalledWith('widget_blocks');
    expect(chain.select).toHaveBeenCalledWith('content_id, product_ids, products_cache');
    expect(chain.eq).toHaveBeenCalledWith('org_id', 'org1');
    expect(chain.eq).toHaveBeenCalledWith('content_type', 'product');
    expect(chain.in).toHaveBeenCalledWith('content_id', ['7', '8']);
    expect(chain.is).toHaveBeenCalledWith('deleted_at', null);
    expect(stats.get('7')).toEqual({ block_count: 2, product_count: 3, out_of_stock_count: 2 });
    expect(stats.has('8')).toBe(false);
  });

  it('lỗi DB thì ném lỗi, không trả số liệu thiếu', async () => {
    getSupabaseAdmin.mockReturnValue(queryChain({ data: null, error: new Error('db down') }));
    await expect(countBlocksByContentIds('org1', 'page', ['1'])).rejects.toThrow('db down');
  });

  it('data null thì trả Map rỗng', async () => {
    getSupabaseAdmin.mockReturnValue(queryChain({ data: null, error: null }));
    expect((await countBlocksByContentIds('org1', 'page', ['1'])).size).toBe(0);
  });
});
