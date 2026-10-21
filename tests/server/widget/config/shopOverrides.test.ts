import { describe, expect, it } from 'vitest';
import { shopBypassesBilling } from '@/server/widget/config/shopOverrides.js';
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

  it('shop internal bypass billing', () => {
    expect(shopBypassesBilling('200000883969')).toBe(true);
    expect(shopBypassesBilling('other')).toBe(false);
  });
});
