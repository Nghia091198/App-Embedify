import { describe, expect, it } from 'vitest';
import { buildHaravanAdminEditUrl } from '@/client/lib/haravanAdminLinks';

describe('buildHaravanAdminEditUrl', () => {
  const shopHost = 'tyt-fashion.myharavan.com';

  it('article — Online Store blog editor', () => {
    expect(buildHaravanAdminEditUrl({ shopHost, content: { type: 'article', id: '123', blogId: '456' } })).toBe(
      'https://tyt-fashion.myharavan.com/admin/sale_channels/online_store/blogs/456/articles/123',
    );
  });

  it('page — Online Store page editor', () => {
    expect(buildHaravanAdminEditUrl({ shopHost, content: { type: 'page', id: '1004191902' } })).toBe(
      'https://tyt-fashion.myharavan.com/admin/sale_channels/online_store/pages/1004191902',
    );
  });

  it('product — admin catalog (không qua online_store)', () => {
    expect(buildHaravanAdminEditUrl({ shopHost, content: { type: 'product', id: '1068004597' } })).toBe(
      'https://tyt-fashion.myharavan.com/admin/products/1068004597',
    );
  });

  it('article thiếu blog_id → null', () => {
    expect(buildHaravanAdminEditUrl({ shopHost, content: { type: 'article', id: '1' } })).toBeNull();
  });
});
