import { afterEach, describe, expect, it, vi } from 'vitest';
import { isBillingWhitelisted } from '@/server/billing/billingWhitelist.js';
import { WIDGET_DEFAULTS } from '@/shared/lib/widgetDefaults.js';
import { WEBHOOK_TOPICS_ACTIVE } from '@/server/haravan/webhook/registry.js';

describe('billing config', () => {
  it('BILLING_ENABLED mặc định false', () => {
    expect(WIDGET_DEFAULTS.BILLING_ENABLED).toBe(false);
  });

  it('WEBHOOK_TOPICS_ACTIVE không có billing khi tắt', () => {
    expect(WEBHOOK_TOPICS_ACTIVE).not.toContain('app_subscriptions/update');
    expect(WEBHOOK_TOPICS_ACTIVE).toContain('app/uninstalled');
  });
});

describe('isBillingWhitelisted', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('shop nội bộ trong danh sách code được miễn billing', () => {
    expect(isBillingWhitelisted('200000883969')).toBe(true);
    expect(isBillingWhitelisted('other')).toBe(false);
  });

  it('thêm shop qua ENV BILLING_WHITELIST_ORG_IDS (không cần sửa code)', () => {
    vi.stubEnv('BILLING_WHITELIST_ORG_IDS', ' 111 , 222,abc ');
    expect(isBillingWhitelisted('111')).toBe(true);
    expect(isBillingWhitelisted('222')).toBe(true);
    expect(isBillingWhitelisted('333')).toBe(false);
  });

  it('giá trị gõ sai trong ENV bị bỏ qua, không khớp nhầm', () => {
    vi.stubEnv('BILLING_WHITELIST_ORG_IDS', 'abc,,  ,');
    expect(isBillingWhitelisted('abc')).toBe(false);
    expect(isBillingWhitelisted('')).toBe(false);
  });

  it('orgId rỗng / null → không miễn', () => {
    expect(isBillingWhitelisted(null)).toBe(false);
    expect(isBillingWhitelisted(undefined)).toBe(false);
    expect(isBillingWhitelisted('  ')).toBe(false);
  });
});
