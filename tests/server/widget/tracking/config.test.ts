import { afterEach, describe, expect, it, vi } from 'vitest';
import { getTrackingConfig } from '@/server/widget/tracking/config';

describe('getTrackingConfig', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('thiếu biến thì tắt', () => {
    vi.stubEnv('TRACKING_ENABLED', undefined);
    expect(getTrackingConfig()).toEqual({ enabled: false });
  });

  it.each(['true', 'TRUE', ' true '])('"%s" thì bật', (value) => {
    vi.stubEnv('TRACKING_ENABLED', value);
    expect(getTrackingConfig()).toEqual({ enabled: true });
  });

  it.each(['', '1', 'false', 'yes', 'on'])('"%s" thì tắt', (value) => {
    vi.stubEnv('TRACKING_ENABLED', value);
    expect(getTrackingConfig()).toEqual({ enabled: false });
  });
});
