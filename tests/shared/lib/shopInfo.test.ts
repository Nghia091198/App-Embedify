import { describe, expect, it } from 'vitest';
import {
  emailFromShopInfo,
  isHaravanServiceEmail,
  operatorEmailOf,
} from '@/shared/lib/shopInfo.js';

describe('shopInfo', () => {
  it('isHaravanServiceEmail', () => {
    expect(isHaravanServiceEmail('app-services-abc@s-200000883969.haravan.com')).toBe(true);
    expect(isHaravanServiceEmail('owner@store.com')).toBe(false);
  });

  it('emailFromShopInfo', () => {
    expect(
      emailFromShopInfo({
        orgid: '1',
        orgname: 'LeMood',
        shop_domain: 'tyt-fashion.myharavan.com',
        email: 'contact@store.com',
      }),
    ).toBe('contact@store.com');
  });

  it('operatorEmailOf: ưu tiên email người đăng nhập, bỏ email dịch vụ thì lấy email shop', () => {
    expect(operatorEmailOf('an@shop.vn', { email: 'contact@store.com' })).toBe('an@shop.vn');
    expect(operatorEmailOf('app-services-abc@s-200000883969.haravan.com', { email: 'contact@store.com' })).toBe('contact@store.com');
    expect(operatorEmailOf(null, { email: 'contact@store.com' })).toBe('contact@store.com');
    expect(operatorEmailOf('app-services-abc@s-200000883969.haravan.com', null)).toBeNull();
  });
});
