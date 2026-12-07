import { describe, expect, it } from 'vitest';
import { DIRECT_PURCHASE_DISCOUNT_PERCENT } from '@/client/content/recommendedThemes';
import { discountedPrice, formatVnd } from '@/client/utils/themePrice';

describe('giá theme', () => {
  it('giảm 15% khi mua trực tiếp', () => {
    expect(DIRECT_PURCHASE_DISCOUNT_PERCENT).toBe(15);
    expect(discountedPrice(2_000_000, DIRECT_PURCHASE_DISCOUNT_PERCENT)).toBe(1_700_000);
    expect(discountedPrice(2_490_000, DIRECT_PURCHASE_DISCOUNT_PERCENT)).toBe(2_116_500);
  });

  it('làm tròn về đồng', () => {
    expect(discountedPrice(1_999_999, DIRECT_PURCHASE_DISCOUNT_PERCENT)).toBe(1_699_999);
  });

  it('định dạng tiền Việt có dấu chấm ngăn cách và chữ đ', () => {
    expect(formatVnd(1_700_000)).toBe('1.700.000đ');
    expect(formatVnd(0)).toBe('0đ');
  });
});
