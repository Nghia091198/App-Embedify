import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getHaravanSessionById: vi.fn(),
  updateSessionTokens: vi.fn(),
  refreshTokens: vi.fn(),
  getShopSubscription: vi.fn(),
  getOrCreateTrialStart: vi.fn(),
}));

vi.mock('@/server/db/sessionStore.js', () => ({
  getHaravanSessionById: mocks.getHaravanSessionById,
  updateSessionTokens: mocks.updateSessionTokens,
}));
vi.mock('@/server/haravan/auth/oauth.js', () => ({ refreshTokens: mocks.refreshTokens }));
vi.mock('@/server/db/shopSubscriptions.js', () => ({ getShopSubscription: mocks.getShopSubscription }));
vi.mock('@/server/db/shopTrials.js', () => ({ getOrCreateTrialStart: mocks.getOrCreateTrialStart }));
vi.mock('@/server/db/shopInstalls.js', () => ({ getShopInstall: vi.fn(async () => null) }));
vi.mock('@/server/widget/publicApi/handlers.js', () => ({ loadPublicBlocks: vi.fn() }));
vi.mock('@/server/api/storefrontProxy.js', () => ({ addToStorefrontCart: vi.fn() }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { buildHonoApp, HONO_ROUTES } from '@/server/hono/app';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import { MS_PER_DAY } from '@/shared/constants/plans';

const ORG_ID = '555';

function sessionRow() {
  return {
    id: 'sess-1',
    user_sub: 'user-1',
    user_email: null,
    user_name: null,
    orgid: ORG_ID,
    orgname: 'Shop',
    access_token: 'access-1',
    id_token: null,
    refresh_token: 'refresh-1',
    token_expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    scope: null,
    shop_info: null,
  };
}

const get = (cookie: string | null = 'wg_sid=sess-1') =>
  buildHonoApp().request(ApiRoute.AdminPlan, { headers: cookie ? { Cookie: cookie } : {} });

describe('GET /api/admin/plan', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('BILLING_ENABLED', 'true');
    delete process.env.BILLING_WHITELIST_ORG_IDS;
    mocks.getHaravanSessionById.mockResolvedValue(sessionRow());
    mocks.getShopSubscription.mockResolvedValue(null);
    mocks.getOrCreateTrialStart.mockResolvedValue(new Date(Date.now() - 5 * MS_PER_DAY));
  });

  it('đã đăng ký trong HONO_ROUTES và dùng đường dẫn đúng', () => {
    expect(ApiRoute.AdminPlan).toBe('/api/admin/plan');
    expect(HONO_ROUTES).toContain(ApiRoute.AdminPlan);
  });

  it('thiếu cookie → 401, không đọc gói', async () => {
    const res = await get(null);
    expect(res.status).toBe(401);
    expect(mocks.getOrCreateTrialStart).not.toHaveBeenCalled();
  });

  it('đang dùng thử: trả gói, ngày còn lại, giới hạn chung; không còn mức dùng; no-store', async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const body = await res.json();
    expect(body).toMatchObject({
      enforced: true,
      plan: 'trial',
      status: 'trialing',
      days_left: 9,
      trial_ending: false,
      can_edit: true,
      limits: { contents: null, blocksPerContent: 10, productsPerBlock: 15, analyticsDays: 180, historyDays: 180 },
    });
    expect(body).not.toHaveProperty('usage');
    expect(body).not.toHaveProperty('over_limit');
    expect(mocks.getOrCreateTrialStart).toHaveBeenCalledWith(ORG_ID);
  });

  it('có gói trả phí 129.000đ: plan paid, cùng giới hạn với dùng thử', async () => {
    mocks.getShopSubscription.mockResolvedValue({ plan: 'x', status: 'active', expires_at: '2099-01-01T00:00:00.000Z', raw_payload: { price: 129000 } });
    const body = await (await get()).json();
    expect(body).toMatchObject({
      plan: 'paid',
      status: 'active',
      can_edit: true,
      limits: { contents: null, blocksPerContent: 10, productsPerBlock: 15, analyticsDays: 180, historyDays: 180 },
    });
  });

  it('hết dùng thử: khoá chỉnh sửa', async () => {
    mocks.getOrCreateTrialStart.mockResolvedValue(new Date(Date.now() - 20 * MS_PER_DAY));
    const body = await (await get()).json();
    expect(body).toMatchObject({ status: 'trial_ended', can_edit: false, days_left: 0 });
  });

  it('billing tắt: không giới hạn, không đọc DB', async () => {
    vi.stubEnv('BILLING_ENABLED', 'false');
    const body = await (await get()).json();
    expect(body).toEqual({
      enforced: false,
      plan: null,
      status: 'unlimited',
      trial_started_at: null,
      expires_at: null,
      days_left: null,
      trial_ending: false,
      can_edit: true,
      limits: null,
    });
    expect(mocks.getShopSubscription).not.toHaveBeenCalled();
    expect(mocks.getOrCreateTrialStart).not.toHaveBeenCalled();
  });

  it('shop trong whitelist: không khoá', async () => {
    process.env.BILLING_WHITELIST_ORG_IDS = ORG_ID;
    const body = await (await get()).json();
    expect(body).toMatchObject({ enforced: false, status: 'unlimited', can_edit: true });
    expect(mocks.getShopSubscription).not.toHaveBeenCalled();
  });

  it('lỗi đọc DB → 500 có request_id, không trả trạng thái mở khoá', async () => {
    mocks.getShopSubscription.mockRejectedValue(new Error('db down'));
    const res = await get();
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ error: 'internal_error', request_id: expect.anything() });
  });
});
