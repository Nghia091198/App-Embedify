import { describe, expect, it } from 'vitest';
import { paginateConfiguredKeys, type ConfiguredContentKey } from '@/server/db/widgetBlocksConfigured.js';

function key(id: string, updated_at: string): ConfiguredContentKey {
  return { content_id: id, blog_id: null, updated_at, block_count: 1 };
}

describe('paginateConfiguredKeys', () => {
  it('phân trang và has_more', () => {
    const keys = [key('1', '3'), key('2', '2'), key('3', '1')];
    const p1 = paginateConfiguredKeys(keys, 1, 2);
    expect(p1.slice.map((k) => k.content_id)).toEqual(['1', '2']);
    expect(p1.has_more).toBe(true);
    expect(p1.total).toBe(3);

    const p2 = paginateConfiguredKeys(keys, 2, 2);
    expect(p2.slice.map((k) => k.content_id)).toEqual(['3']);
    expect(p2.has_more).toBe(false);
  });
});
