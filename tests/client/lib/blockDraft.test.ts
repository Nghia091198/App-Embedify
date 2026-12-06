import { describe, expect, it } from 'vitest';
import { buildStorefrontLiveUrl, emptyBlock, firstFreePosition, itemToSnapshot } from '@/client/lib/blockDraft';

describe('buildStorefrontLiveUrl', () => {
  const base = 'https://shop.example.com';

  it('dựng link theo loại nội dung', () => {
    expect(buildStorefrontLiveUrl({ storefrontBase: base, type: 'page', handle: 'lien-he' })).toBe(`${base}/pages/lien-he`);
    expect(buildStorefrontLiveUrl({ storefrontBase: base, type: 'product', handle: 'son' })).toBe(`${base}/products/son`);
    expect(buildStorefrontLiveUrl({ storefrontBase: base, type: 'article', handle: 'bai-1', blogHandle: 'tin-tuc' })).toBe(
      `${base}/blogs/tin-tuc/bai-1`,
    );
  });

  it('bỏ dấu / cuối của domain và mã hoá handle', () => {
    expect(buildStorefrontLiveUrl({ storefrontBase: `${base}/`, type: 'product', handle: 'a b' })).toBe(`${base}/products/a%20b`);
  });

  it('thiếu domain, handle hoặc blog handle (bài viết) thì null', () => {
    expect(buildStorefrontLiveUrl({ storefrontBase: undefined, type: 'page', handle: 'x' })).toBeNull();
    expect(buildStorefrontLiveUrl({ storefrontBase: ' ', type: 'page', handle: 'x' })).toBeNull();
    expect(buildStorefrontLiveUrl({ storefrontBase: base, type: 'page', handle: '' })).toBeNull();
    expect(buildStorefrontLiveUrl({ storefrontBase: base, type: 'article', handle: 'x' })).toBeNull();
  });
});

describe('emptyBlock', () => {
  it('block mới ở đầu bài, lưới 4 cột, id cục bộ duy nhất', () => {
    const a = emptyBlock(2, 'article', '55');
    const b = emptyBlock(3, 'article', '55');
    expect(a).toMatchObject({
      content_type: 'article',
      content_id: '55',
      block_index: 2,
      position: 'start',
      display_type: 'grid',
      grid_desktop_cols: 4,
      grid_mobile_cols: 2,
      grid_gap_px: 12,
      title: null,
      product_ids: [],
      products_cache: [],
    });
    expect(a.id.startsWith('local-')).toBe(true);
    expect(a.id).not.toBe(b.id);
  });
});

describe('firstFreePosition', () => {
  const positions = ['start', 'after_p_1', 'after_p_2', 'end'];

  it('chưa có block thì đầu bài', () => {
    expect(firstFreePosition({ positions, taken: [] })).toBe('start');
  });

  it('đầu bài đã có block thì vị trí kế tiếp còn trống', () => {
    expect(firstFreePosition({ positions, taken: ['start'] })).toBe('after_p_1');
    expect(firstFreePosition({ positions, taken: ['start', 'after_p_1'] })).toBe('after_p_2');
  });

  it('bỏ qua vị trí bị chiếm nằm giữa, lấy chỗ trống đầu tiên theo thứ tự bài', () => {
    expect(firstFreePosition({ positions, taken: ['after_p_1', 'end'] })).toBe('start');
    expect(firstFreePosition({ positions, taken: ['start', 'after_p_2'] })).toBe('after_p_1');
  });

  it('hết chỗ trống thì lấy vị trí cuối; không có danh sách thì đầu bài', () => {
    expect(firstFreePosition({ positions, taken: positions })).toBe('end');
    expect(firstFreePosition({ positions: [], taken: [] })).toBe('start');
  });
});

describe('itemToSnapshot', () => {
  it('dựng snapshot tối thiểu từ dòng danh sách; mặc định còn hàng và hiển thị', () => {
    const snap = itemToSnapshot({ id: '9', title: 'Son', handle: 'son', price: '100.000đ', thumbnail: 'https://cdn/x.png' });
    expect(snap).toMatchObject({
      id: '9',
      title: 'Son',
      url: '/products/son',
      formatted_price: '100.000đ',
      featured_image: 'https://cdn/x.png',
      available: true,
      published: true,
      variants: [],
    });
  });

  it('giữ trạng thái hết hàng và ẩn', () => {
    const snap = itemToSnapshot({ id: '9', title: 'Son', handle: '', available: false, published: false });
    expect(snap).toMatchObject({ available: false, published: false, url: '', featured_image: null, sku: null });
  });
});
