import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  insertOpsOutbox: vi.fn(),
  recordShopInstall: vi.fn(),
  markShopUninstalled: vi.fn(),
  touchShopActivity: vi.fn(),
  getShopInstall: vi.fn(),
  getShopSubscription: vi.fn(),
  getTrialStart: vi.fn(),
}));

vi.mock('@/server/db/opsOutbox.js', () => ({ insertOpsOutbox: mocks.insertOpsOutbox }));
vi.mock('@/server/db/shopInstalls.js', () => ({
  recordShopInstall: mocks.recordShopInstall,
  markShopUninstalled: mocks.markShopUninstalled,
  touchShopActivity: mocks.touchShopActivity,
  getShopInstall: mocks.getShopInstall,
}));
vi.mock('@/server/db/shopSubscriptions.js', () => ({ getShopSubscription: mocks.getShopSubscription }));
vi.mock('@/server/db/shopTrials.js', () => ({ getTrialStart: mocks.getTrialStart }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { resetShopActivityThrottle, trackShopActivity, trackShopInstall, trackShopUninstall } from '@/server/opsHub/events';
import { OpsEventType, SHOP_ACTIVITY_EVENT_INTERVAL_MS, SHOP_ACTIVITY_WRITE_INTERVAL_MS, ShopInstallChange } from '@/shared/constants/opsHub';

const NOW = new Date('2026-12-08T07:00:00.000Z');
const ORG = '200';
const PROFILE = { shopName: 'TYT Kid', shopDomain: 'tyt-kid.myharavan.com', ownerEmail: 'owner@tytkid.vn' };

function installRow() {
  return {
    org_id: ORG,
    shop_name: 'TYT Kid',
    shop_domain: 'tyt-kid.myharavan.com',
    primary_domain: null,
    owner_email: 'owner@tytkid.vn',
    tags: [],
    installed_at: NOW.toISOString(),
    uninstalled_at: null,
    reinstall_count: 0,
    last_active_at: null,
    locked_at: null,
    lock_reason: null,
    trial_ends_override: null,
    comped: false,
    comped_note: null,
  };
}

function enableHub() {
  vi.stubEnv('OPS_HUB_URL', 'https://hub.test');
  vi.stubEnv('OPS_HUB_APP_ID', 'embedify');
  vi.stubEnv('OPS_HUB_SECRET', 'secret');
  vi.stubEnv('BILLING_ENABLED', 'true');
}

const enqueuedTypes = () => mocks.insertOpsOutbox.mock.calls.map(([input]) => input.type);

describe('ghi danh bạ shop và sự kiện Ops Hub', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetShopActivityThrottle();
    enableHub();
    mocks.getShopInstall.mockResolvedValue(installRow());
    mocks.getShopSubscription.mockResolvedValue(null);
    mocks.getTrialStart.mockResolvedValue(NOW);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('cài mới hoặc cài lại: ghi danh bạ và gửi shop.installed kèm trạng thái shop', async () => {
    mocks.recordShopInstall.mockResolvedValue(ShopInstallChange.Installed);
    await trackShopInstall(ORG, PROFILE, NOW);
    expect(mocks.recordShopInstall).toHaveBeenCalledWith(ORG, PROFILE, NOW);
    expect(enqueuedTypes()).toEqual([OpsEventType.ShopInstalled]);
    expect(mocks.insertOpsOutbox.mock.calls[0]?.[0].payload.shop).toMatchObject({ org_id: ORG, shop_name: 'TYT Kid', status: 'trial' });

    mocks.recordShopInstall.mockResolvedValue(ShopInstallChange.Reinstalled);
    await trackShopInstall(ORG, PROFILE, NOW);
    expect(enqueuedTypes()).toEqual([OpsEventType.ShopInstalled, OpsEventType.ShopInstalled]);
  });

  it('đăng nhập lại không đổi gì thì không gửi; đổi tên/domain thì gửi shop.updated', async () => {
    mocks.recordShopInstall.mockResolvedValue(ShopInstallChange.Unchanged);
    await trackShopInstall(ORG, PROFILE, NOW);
    expect(mocks.insertOpsOutbox).not.toHaveBeenCalled();
    mocks.recordShopInstall.mockResolvedValue(ShopInstallChange.ProfileChanged);
    await trackShopInstall(ORG, PROFILE, NOW);
    expect(enqueuedTypes()).toEqual([OpsEventType.ShopUpdated]);
  });

  it('gỡ app: chỉ đánh dấu, không xoá; gửi shop.uninstalled', async () => {
    mocks.getShopInstall.mockResolvedValue({ ...installRow(), uninstalled_at: NOW.toISOString() });
    await trackShopUninstall(ORG, NOW);
    expect(mocks.markShopUninstalled).toHaveBeenCalledWith(ORG, NOW);
    expect(enqueuedTypes()).toEqual([OpsEventType.ShopUninstalled]);
    expect(mocks.insertOpsOutbox.mock.calls[0]?.[0].payload.shop.status).toBe('uninstalled');
  });

  it('chưa cấu hình Ops Hub: vẫn ghi danh bạ nhưng không đưa sự kiện vào hàng đợi', async () => {
    vi.stubEnv('OPS_HUB_SECRET', '');
    mocks.recordShopInstall.mockResolvedValue(ShopInstallChange.Installed);
    await trackShopInstall(ORG, PROFILE, NOW);
    expect(mocks.recordShopInstall).toHaveBeenCalled();
    expect(mocks.insertOpsOutbox).not.toHaveBeenCalled();
  });

  it('hoạt động gần nhất: ghi DB tối đa 1 lần / 5 phút, gửi shop.activity khi đã im lặng quá 1 giờ', async () => {
    mocks.touchShopActivity.mockResolvedValue(new Date(NOW.getTime() - SHOP_ACTIVITY_EVENT_INTERVAL_MS - 1).toISOString());
    await trackShopActivity(ORG, NOW);
    await trackShopActivity(ORG, new Date(NOW.getTime() + 1000));
    expect(mocks.touchShopActivity).toHaveBeenCalledTimes(1);
    expect(enqueuedTypes()).toEqual([OpsEventType.ShopActivity]);

    const later = new Date(NOW.getTime() + SHOP_ACTIVITY_WRITE_INTERVAL_MS);
    mocks.touchShopActivity.mockResolvedValue(NOW.toISOString());
    await trackShopActivity(ORG, later);
    expect(mocks.touchShopActivity).toHaveBeenCalledTimes(2);
    expect(enqueuedTypes()).toEqual([OpsEventType.ShopActivity]);
  });

  it('lỗi DB không làm hỏng luồng đăng nhập', async () => {
    mocks.recordShopInstall.mockRejectedValue(new Error('db down'));
    await expect(trackShopInstall(ORG, PROFILE, NOW)).resolves.toBeUndefined();
  });
});
