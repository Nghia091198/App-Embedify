import type { Request } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function chain() {
  const node: Record<string, unknown> = {};
  for (const key of ['select', 'eq', 'is', 'delete', 'update']) node[key] = () => node;
  node.then = (resolve: (value: unknown) => void) => resolve({ data: [], error: null });
  return node;
}

vi.mock('@/server/db/client.js', () => ({ getSupabaseAdmin: () => ({ from: () => chain() }) }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { handleProductDeleted } from '@/server/haravan/webhook/handlers/productDeleted.js';
import { handleProductUpdated } from '@/server/haravan/webhook/handlers/productUpdated.js';
import { onProductChange, type ProductChange } from '@/server/haravan/webhook/productEvents';

function mockReq(body: unknown, headers: Record<string, string> = {}): Request {
  return {
    body,
    query: {},
    get(name: string) {
      const key = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase());
      return key ? headers[key] : undefined;
    },
  } as Request;
}

describe('webhook sản phẩm phát sự kiện cho chỉ mục gợi ý', () => {
  const events: ProductChange[] = [];
  let stop: () => void;

  beforeEach(() => {
    events.length = 0;
    stop = onProductChange((change) => events.push(change));
  });

  afterEach(() => {
    stop();
  });

  it('products/update hợp lệ phát upsert kèm nguyên payload', async () => {
    const body = { id: 10, org_id: 'org1', title: 'Son', body_html: '<p>x</p>' };
    await handleProductUpdated(mockReq(body, { 'X-Org-Id': 'org1' }));
    expect(events).toEqual([{ kind: 'upsert', orgId: 'org1', payload: body }]);
  });

  it('products/update có org nhưng không đọc được id thì phát invalidate', async () => {
    await handleProductUpdated(mockReq({ org_id: 'org1', title: 'Son' }, { 'X-Org-Id': 'org1' }));
    expect(events).toEqual([{ kind: 'invalidate', orgId: 'org1' }]);
  });

  it('products/update thiếu org thì không phát gì', async () => {
    await handleProductUpdated(mockReq({ id: 10 }));
    expect(events).toEqual([]);
  });

  it('products/update với body_html rỗng vẫn phát sự kiện trước khi xoá block', async () => {
    await handleProductUpdated(mockReq({ id: 10, org_id: 'org1', title: 'Son', body_html: '  ' }, { 'X-Org-Id': 'org1' }));
    expect(events.map((event) => event.kind)).toEqual(['upsert']);
  });

  it('products/deleted phát delete với id dạng chuỗi', async () => {
    await handleProductDeleted(mockReq({ id: 10, org_id: 'org1' }, { 'X-Org-Id': 'org1' }));
    expect(events).toEqual([{ kind: 'delete', orgId: 'org1', productId: '10' }]);
  });

  it('products/deleted có org nhưng không có id thì phát invalidate', async () => {
    await handleProductDeleted(mockReq({ org_id: 'org1' }, { 'X-Org-Id': 'org1' }));
    expect(events).toEqual([{ kind: 'invalidate', orgId: 'org1' }]);
  });

  it('products/deleted thiếu org thì không phát gì', async () => {
    await handleProductDeleted(mockReq({ id: 10 }));
    expect(events).toEqual([]);
  });
});
