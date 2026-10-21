import { describe, expect, it } from 'vitest';
import { buildConfigUpdate } from '@/server/widget/config/configUpdate';

const asMap = (body: Record<string, unknown>) => Object.fromEntries(buildConfigUpdate(body));

describe('buildConfigUpdate', () => {
  it('boolean → "true"/"false"; sai kiểu bị bỏ qua', () => {
    expect(asMap({ show_price: true, enable_contact: false, enable_quick_view: 'yes' })).toEqual({
      show_price: 'true',
      enable_contact: 'false',
    });
  });

  it('chuỗi CSS / URL / nhãn giữ nguyên văn (kể cả khoảng trắng)', () => {
    expect(asMap({ custom_css: '  .a{}  ', contact_label: ' Liên hệ ' })).toEqual({
      custom_css: '  .a{}  ',
      contact_label: ' Liên hệ ',
    });
  });

  it('selector badge giỏ được trim', () => {
    expect(asMap({ theme_cart_count_selector: '  .cart-count ' })).toEqual({ theme_cart_count_selector: '.cart-count' });
  });

  it('primary_color rỗng → màu mặc định', () => {
    expect(asMap({ primary_color: '   ' })).toEqual({ primary_color: '#1d9e75' });
    expect(asMap({ primary_color: ' #ff0000 ' })).toEqual({ primary_color: '#ff0000' });
  });

  it('màu theme được làm sạch trước khi vào CSS', () => {
    const out = asMap({ theme_page_bg: 'red; } body { display:none' });
    expect(out.theme_page_bg).not.toContain('}');
  });

  it('product_thumb_count nhận số hoặc chuỗi, bị kẹp trong giới hạn', () => {
    expect(Number(asMap({ product_thumb_count: 999 }).product_thumb_count)).toBeLessThanOrEqual(8);
    expect(asMap({ product_thumb_count: '3' })).toEqual({ product_thumb_count: '3' });
  });

  it('key lạ không được lưu', () => {
    expect(asMap({ is_admin: true, max_blocks_per_content: 999 })).toEqual({});
  });
});
