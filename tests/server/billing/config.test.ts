import { afterEach, describe, expect, it, vi } from 'vitest';
import { getBillingConfig } from '@/server/billing/config.js';

describe('getBillingConfig', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('thiếu biến thì tắt', () => {
    vi.stubEnv('BILLING_ENABLED', undefined);
    expect(getBillingConfig()).toEqual({ enabled: false });
  });

  it.each(['true', 'TRUE', 'True', ' true '])('"%s" thì bật', (value) => {
    vi.stubEnv('BILLING_ENABLED', value);
    expect(getBillingConfig()).toEqual({ enabled: true });
  });

  it.each(['', '1', 'false', 'yes', 'on', 'truee', ' '])('"%s" thì tắt', (value) => {
    vi.stubEnv('BILLING_ENABLED', value);
    expect(getBillingConfig()).toEqual({ enabled: false });
  });

  it('đọc lại biến mỗi lần gọi', () => {
    vi.stubEnv('BILLING_ENABLED', 'true');
    expect(getBillingConfig().enabled).toBe(true);
    vi.stubEnv('BILLING_ENABLED', 'false');
    expect(getBillingConfig().enabled).toBe(false);
  });
});
