import { describe, expect, it } from 'vitest';
import { API_ERROR_STATUS, ApiErrorCode } from '@/shared/constants/apiErrors';
import {
  MS_PER_DAY,
  PLAN_LIMITS,
  PLAN_NAME,
  PLAN_PRICE_VND,
  PlanId,
  PlanStatus,
  TRIAL_DAYS,
  TRIAL_ENDING_DAYS,
} from '@/shared/constants/plans';
import { WIDGET_DEFAULTS } from '@/shared/constants/widgetDefaults';

describe('mô hình một gói', () => {
  it('chỉ còn dùng thử và gói trả phí', () => {
    expect(PlanId).toEqual({ Trial: 'trial', Paid: 'paid' });
  });

  it('một bộ giới hạn dùng chung, đúng business/GOI-DICH-VU.md', () => {
    expect(PLAN_LIMITS).toEqual({ contents: null, blocksPerContent: 10, productsPerBlock: 15, analyticsDays: 180, historyDays: 180 });
  });

  it('WIDGET_DEFAULTS đọc cùng hằng số: 10 block / nội dung, 15 sản phẩm / block', () => {
    expect(WIDGET_DEFAULTS.MAX_BLOCKS_PER_CONTENT).toBe(10);
    expect(WIDGET_DEFAULTS.MAX_PRODUCTS_PER_BLOCK).toBe(15);
    expect(WIDGET_DEFAULTS.MAX_BLOCKS_PER_CONTENT).toBe(PLAN_LIMITS.blocksPerContent);
    expect(WIDGET_DEFAULTS.MAX_PRODUCTS_PER_BLOCK).toBe(PLAN_LIMITS.productsPerBlock);
  });

  it('một giá, tên gói, thời hạn dùng thử và mốc sắp hết', () => {
    expect(PLAN_PRICE_VND).toBe(129000);
    expect(PLAN_NAME).toBe('Embedify');
    expect(TRIAL_DAYS).toBe(14);
    expect(TRIAL_ENDING_DAYS).toBe(3);
    expect(MS_PER_DAY).toBe(86_400_000);
  });

  it('giá trị trạng thái gói khoá cứng', () => {
    expect(PlanStatus).toEqual({
      Unlimited: 'unlimited',
      Trialing: 'trialing',
      TrialEnded: 'trial_ended',
      Active: 'active',
      PlanEnded: 'plan_ended',
      PaymentFailed: 'payment_failed',
      Locked: 'locked',
    });
  });
});

describe('mã lỗi gói', () => {
  it('chỉ còn plan_locked (403); các mã giới hạn theo gói đã bỏ', () => {
    expect(ApiErrorCode.PlanLocked).toBe('plan_locked');
    expect(API_ERROR_STATUS[ApiErrorCode.PlanLocked]).toBe(403);
    const codes = Object.values(ApiErrorCode) as string[];
    for (const removed of ['plan_content_limit', 'plan_block_limit', 'plan_product_limit']) {
      expect(codes).not.toContain(removed);
    }
  });

  it('mã cũ không đổi', () => {
    expect(ApiErrorCode.TooManyBlocks).toBe('too_many_blocks');
    expect(ApiErrorCode.TooManyProducts).toBe('too_many_products');
    expect(API_ERROR_STATUS[ApiErrorCode.TooManyBlocks]).toBe(400);
    expect(API_ERROR_STATUS[ApiErrorCode.TooManyProducts]).toBe(400);
  });
});
