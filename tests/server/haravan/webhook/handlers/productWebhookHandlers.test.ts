import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { Request } from 'express';

const mockFrom = vi.fn();
const mockGetSupabaseAdmin = vi.fn(() => ({ from: mockFrom }));

vi.mock('@/server/db/client.js', () => ({
  getSupabaseAdmin: () => mockGetSupabaseAdmin(),
}));

import { handleProductUpdated } from '@/server/haravan/webhook/handlers/productUpdated.js';
import { handleProductDeleted } from '@/server/haravan/webhook/handlers/productDeleted.js';

function mockReq(body: unknown, headers?: Record<string, string>): Request {
  const h = headers ?? {};
  return {
    body,
    query: {},
    get(name: string) {
      const key = Object.keys(h).find((k) => k.toLowerCase() === name.toLowerCase());
      return key ? h[key] : undefined;
    },
  } as Request;
}

type Chain = {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  is: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
};

function chainMock(final: { data?: unknown; error?: unknown }): Chain {
  const c: Chain = {
    select: vi.fn(),
    eq: vi.fn(),
    is: vi.fn(),
    delete: vi.fn(),
    update: vi.fn(),
  };
  for (const key of ['select', 'eq', 'is', 'delete', 'update'] as const) {
    c[key].mockReturnValue(c);
  }
  const thenable = {
    ...c,
    then: (resolve: (v: unknown) => void) => resolve(final),
  };
  c.eq.mockImplementation(() => thenable);
  c.is.mockImplementation(() => thenable);
  return c;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('handleProductUpdated', () => {
  it('thiếu org_id — không gọi DB', async () => {
    await handleProductUpdated(mockReq({ id: 1 }));
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('body_html rỗng — xóa block product content', async () => {
    const del = chainMock({ error: null });
    mockFrom.mockReturnValue(del);

    await handleProductUpdated(
      mockReq({ id: 10, org_id: 'org1', body_html: '   ' }, { 'X-Org-Id': 'org1' }),
    );

    expect(mockFrom).toHaveBeenCalledWith('widget_blocks');
    expect(del.delete).toHaveBeenCalled();
    expect(del.eq).toHaveBeenCalled();
  });

  it('cập nhật products_cache block chứa sản phẩm', async () => {
    const selectChain = chainMock({
      data: [
        {
          id: 'block-a',
          product_ids: ['10', '20'],
          products_cache: [
            { id: '10', title: 'Old', price: 1 },
            { id: '20', title: 'Other', price: 2 },
          ],
        },
      ],
      error: null,
    });
    const updateChain = chainMock({ error: null });
    let call = 0;
    mockFrom.mockImplementation(() => {
      call += 1;
      return call === 1 ? selectChain : updateChain;
    });

    await handleProductUpdated(
      mockReq({
        id: 10,
        org_id: 'org1',
        title: 'New title',
        variants: [{ price: 500, formatted_price: '500 ₫' }],
      }),
    );

    expect(selectChain.select).toHaveBeenCalled();
    expect(updateChain.update).toHaveBeenCalledWith(
      expect.objectContaining({
        products_cache: expect.arrayContaining([
          expect.objectContaining({ id: '10', title: 'New title', price: 500 }),
          expect.objectContaining({ id: '20', title: 'Other' }),
        ]),
      }),
    );
  });
});

describe('handleProductDeleted', () => {
  it('thiếu product id — không gọi DB', async () => {
    await handleProductDeleted(mockReq({ org_id: 'o1' }));
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('xóa hết product trong block → delete block', async () => {
    const selectChain = chainMock({
      data: [{ id: 'b1', product_ids: ['5'], products_cache: [{ id: '5', title: 'X' }] }],
      error: null,
    });
    const delChain = chainMock({ error: null });
    let call = 0;
    mockFrom.mockImplementation(() => {
      call += 1;
      return call === 1 ? selectChain : delChain;
    });

    await handleProductDeleted(mockReq({ id: 5, org_id: 'org9' }));

    expect(delChain.delete).toHaveBeenCalled();
  });

  it('còn sản phẩm khác → update block', async () => {
    const selectChain = chainMock({
      data: [
        {
          id: 'b2',
          product_ids: ['1', '2'],
          products_cache: [
            { id: '1', title: 'A' },
            { id: '2', title: 'B' },
          ],
        },
      ],
      error: null,
    });
    const updateChain = chainMock({ error: null });
    let call = 0;
    mockFrom.mockImplementation(() => {
      call += 1;
      return call === 1 ? selectChain : updateChain;
    });

    await handleProductDeleted(mockReq({ id: 1, org_id: 'org9' }));

    expect(updateChain.update).toHaveBeenCalledWith(
      expect.objectContaining({
        product_ids: ['2'],
        products_cache: [expect.objectContaining({ id: '2' })],
      }),
    );
  });
});
