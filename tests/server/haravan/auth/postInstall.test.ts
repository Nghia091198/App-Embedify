import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  restoreWidgetDataIfDeleted: vi.fn(),
  getOrCreateTrialStart: vi.fn(),
  subscribeWebhook: vi.fn(),
  createScriptTag: vi.fn(),
  purgeWidgetScriptTags: vi.fn(),
  warn: vi.fn(),
}));

vi.mock('@/server/db/sessionStore.js', () => ({ restoreWidgetDataIfDeleted: mocks.restoreWidgetDataIfDeleted }));
vi.mock('@/server/db/shopTrials.js', () => ({ getOrCreateTrialStart: mocks.getOrCreateTrialStart }));
vi.mock('@/server/haravan/webhook/subscribeApi.js', () => ({ subscribeWebhook: mocks.subscribeWebhook }));
vi.mock('@/server/haravan/services/scriptTags.js', () => ({
  createScriptTag: mocks.createScriptTag,
  purgeWidgetScriptTags: mocks.purgeWidgetScriptTags,
}));
vi.mock('@/server/haravan/services/shop.js', () => ({
  getHaravanOperatorEmail: vi.fn(),
  getShopContactEmail: vi.fn(),
  getShopDomain: vi.fn(),
}));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: mocks.warn, error: vi.fn(), child: vi.fn() }),
}));

import { runPostInstallTasks } from '@/server/haravan/auth/postInstall';

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

describe('runPostInstallTasks: ngày bắt đầu dùng thử', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('BILLING_ENABLED', 'true');
    mocks.restoreWidgetDataIfDeleted.mockResolvedValue(undefined);
    mocks.getOrCreateTrialStart.mockResolvedValue(new Date());
    mocks.subscribeWebhook.mockResolvedValue(true);
  });

  it('billing bật: ghi ngày bắt đầu dùng thử cho org', async () => {
    runPostInstallTasks('token', '123');
    await flush();
    expect(mocks.getOrCreateTrialStart).toHaveBeenCalledWith('123');
  });

  it('billing tắt: không đụng bảng dùng thử', async () => {
    vi.stubEnv('BILLING_ENABLED', 'false');
    runPostInstallTasks('token', '123');
    await flush();
    expect(mocks.getOrCreateTrialStart).not.toHaveBeenCalled();
    expect(mocks.restoreWidgetDataIfDeleted).toHaveBeenCalledWith('123');
  });

  it('không có orgId: không ghi', async () => {
    runPostInstallTasks('token', null);
    await flush();
    expect(mocks.getOrCreateTrialStart).not.toHaveBeenCalled();
  });

  it('ghi thất bại chỉ cảnh báo, không chặn các việc cài đặt khác', async () => {
    mocks.getOrCreateTrialStart.mockRejectedValue(new Error('db down'));
    runPostInstallTasks('token', '123');
    await flush();
    expect(mocks.warn).toHaveBeenCalledWith('post-install: record trial start failed', expect.objectContaining({ org_id: '123' }));
    expect(mocks.restoreWidgetDataIfDeleted).toHaveBeenCalledWith('123');
    expect(mocks.subscribeWebhook).toHaveBeenCalledWith('token');
  });
});
