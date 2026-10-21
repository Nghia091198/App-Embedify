import { describe, expect, it } from 'vitest';
import {
  emailFromShopInfo,
  isHaravanServiceEmail,
  resolveHistoryHoverEmail,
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

  it('resolveHistoryHoverEmail ưu tiên mail người thao tác', () => {
    expect(
      resolveHistoryHoverEmail(
        'staff@store.com',
        'app-services-x@s-1.haravan.com',
      ),
    ).toBe('staff@store.com');
  });
});
