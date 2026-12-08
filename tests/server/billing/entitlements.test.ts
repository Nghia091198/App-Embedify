import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getShopSubscription: vi.fn(),
  getOrCreateTrialStart: vi.fn(),
  getShopInstall: vi.fn(),
  warn: vi.fn(),
}));

vi.mock('@/server/db/shopSubscriptions.js', () => ({ getShopSubscription: mocks.getShopSubscription }));
vi.mock('@/server/db/shopTrials.js', () => ({ getOrCreateTrialStart: mocks.getOrCreateTrialStart }));
vi.mock('@/server/db/shopInstalls.js', () => ({ getShopInstall: mocks.getShopInstall }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: mocks.warn, error: vi.fn(), child: vi.fn() }),
}));

import {
  BILLING_OFF_ENTITLEMENTS,
  getEntitlements,
  resolveEntitlements,
  WHITELISTED_ENTITLEMENTS,
} from '@/server/billing/entitlements';
import { MS_PER_DAY, PLAN_LIMITS, PLAN_PRICE_VND, PlanId, PlanStatus, TRIAL_DAYS } from '@/shared/constants/plans';

const START = new Date('2026-11-28T03:00:00.000Z');
const at = (days: number, extraMs = 0) => new Date(START.getTime() + days * MS_PER_DAY + extraMs);
const sub = (status: string, price: unknown = PLAN_PRICE_VND, expires: string | null = '2027-01-10T00:00:00.000Z') => ({
  plan: 'x',
  status,
  expires_at: expires,
  raw_payload: { price },
});
const trial = (now: Date) => resolveEntitlements({ subscription: null, trialStartedAt: START, now });

describe('dùng thử', () => {
  it('ngày đầu: đang dùng thử, còn 14 ngày, mở chỉnh sửa, cùng giới hạn với gói trả phí', () => {
    const e = trial(START);
    expect(e).toMatchObject({
      enforced: true,
      plan: PlanId.Trial,
      status: PlanStatus.Trialing,
      daysLeft: TRIAL_DAYS,
      trialEnding: false,
      canEdit: true,
      limits: PLAN_LIMITS,
      trialStartedAt: START.toISOString(),
      expiresAt: at(TRIAL_DAYS).toISOString(),
    });
  });

  it('còn đúng 4 ngày: chưa sắp hết; còn đúng 3 ngày: sắp hết', () => {
    expect(trial(at(TRIAL_DAYS - 4)).trialEnding).toBe(false);
    expect(trial(at(TRIAL_DAYS - 4)).daysLeft).toBe(4);
    expect(trial(at(TRIAL_DAYS - 3)).trialEnding).toBe(true);
    expect(trial(at(TRIAL_DAYS - 3)).daysLeft).toBe(3);
  });

  it('số ngày làm tròn lên: còn 2 ngày rưỡi tính là 3 ngày', () => {
    const e = trial(at(TRIAL_DAYS - 3, MS_PER_DAY / 2));
    expect(e.daysLeft).toBe(3);
    expect(e.trialEnding).toBe(true);
    expect(e.status).toBe(PlanStatus.Trialing);
  });

  it('còn 1 mili giây vẫn dùng thử; đúng thời điểm hết hạn thì khoá chỉnh sửa', () => {
    expect(trial(at(TRIAL_DAYS, -1))).toMatchObject({ status: PlanStatus.Trialing, canEdit: true, daysLeft: 1 });
    expect(trial(at(TRIAL_DAYS))).toMatchObject({ status: PlanStatus.TrialEnded, canEdit: false, daysLeft: 0, trialEnding: false });
    expect(trial(at(TRIAL_DAYS + 30))).toMatchObject({ status: PlanStatus.TrialEnded, canEdit: false, daysLeft: 0 });
  });
});

describe('gói trả phí', () => {
  const now = at(5);

  it('active còn hạn → active, mở chỉnh sửa, gói Paid, giá khớp thì không cảnh báo', () => {
    mocks.warn.mockClear();
    expect(resolveEntitlements({ subscription: sub('active', PLAN_PRICE_VND), trialStartedAt: START, now })).toMatchObject({
      status: PlanStatus.Active,
      plan: PlanId.Paid,
      canEdit: true,
      limits: PLAN_LIMITS,
      trialEnding: false,
    });
    expect(mocks.warn).not.toHaveBeenCalled();
  });

  it('dùng thử và gói trả phí cùng một bộ giới hạn', () => {
    const paid = resolveEntitlements({ subscription: sub('active'), trialStartedAt: START, now });
    expect(paid.limits).toEqual(trial(now).limits);
    expect(paid.limits).toEqual({ contents: null, blocksPerContent: 10, productsPerBlock: 15, analyticsDays: 180, historyDays: 180 });
  });

  it('giá dạng chuỗi hoặc lồng trong app_subscription vẫn khớp bằng Number()', () => {
    mocks.warn.mockClear();
    const nested = { plan: 'x', status: 'active', expires_at: null, raw_payload: { app_subscription: { price: '129000' } } };
    expect(resolveEntitlements({ subscription: nested, trialStartedAt: START, now }).plan).toBe(PlanId.Paid);
    expect(resolveEntitlements({ subscription: sub('active', '129000.0'), trialStartedAt: START, now }).plan).toBe(PlanId.Paid);
    expect(mocks.warn).not.toHaveBeenCalled();
  });

  it('giá khác 129000 → logger.warn rồi vẫn coi là Paid', () => {
    for (const price of [50000, 299000, 'abc', null]) {
      mocks.warn.mockClear();
      expect(resolveEntitlements({ subscription: sub('active', price), trialStartedAt: START, now })).toMatchObject({
        plan: PlanId.Paid,
        status: PlanStatus.Active,
        canEdit: true,
      });
      expect(mocks.warn).toHaveBeenCalledTimes(1);
    }
    mocks.warn.mockClear();
    expect(
      resolveEntitlements({ subscription: { plan: 'x', status: 'active', expires_at: null, raw_payload: null }, trialStartedAt: START, now }).plan,
    ).toBe(PlanId.Paid);
    expect(mocks.warn).toHaveBeenCalledTimes(1);
  });

  it('active nhưng quá expires_at → plan_ended, khoá', () => {
    const e = resolveEntitlements({ subscription: sub('active', PLAN_PRICE_VND, at(4).toISOString()), trialStartedAt: START, now });
    expect(e).toMatchObject({ status: PlanStatus.PlanEnded, canEdit: false, plan: PlanId.Paid });
  });

  it('active đúng thời điểm expires_at → plan_ended', () => {
    const e = resolveEntitlements({ subscription: sub('active', PLAN_PRICE_VND, now.toISOString()), trialStartedAt: START, now });
    expect(e.status).toBe(PlanStatus.PlanEnded);
  });

  it('active không có expires_at → vẫn active', () => {
    expect(resolveEntitlements({ subscription: sub('active', PLAN_PRICE_VND, null), trialStartedAt: START, now })).toMatchObject({
      status: PlanStatus.Active,
      daysLeft: null,
      expiresAt: null,
    });
  });

  it('cancelled / canceled / expired → plan_ended, khoá, kể cả khi expires_at còn xa', () => {
    for (const status of ['cancelled', 'canceled', 'expired', ' EXPIRED ']) {
      expect(resolveEntitlements({ subscription: sub(status), trialStartedAt: START, now })).toMatchObject({
        status: PlanStatus.PlanEnded,
        canEdit: false,
      });
    }
  });

  it('pending → không khoá, giữ trạng thái dùng thử', () => {
    expect(resolveEntitlements({ subscription: sub('pending'), trialStartedAt: START, now })).toMatchObject({
      status: PlanStatus.Trialing,
      plan: PlanId.Trial,
      canEdit: true,
    });
  });

  it('pending khi dùng thử đã hết: vẫn theo trạng thái dùng thử (hết dùng thử)', () => {
    expect(resolveEntitlements({ subscription: sub('pending'), trialStartedAt: START, now: at(TRIAL_DAYS + 1) })).toMatchObject({
      status: PlanStatus.TrialEnded,
      canEdit: false,
    });
  });

  it('status lạ → logger.warn rồi payment_failed, khoá', () => {
    mocks.warn.mockClear();
    const e = resolveEntitlements({ subscription: sub('frozen'), trialStartedAt: START, now });
    expect(e).toMatchObject({ status: PlanStatus.PaymentFailed, canEdit: false, plan: PlanId.Paid });
    expect(mocks.warn).toHaveBeenCalledWith(expect.stringContaining('unknown subscription status'), { status: 'frozen' });
  });

  it('gói trả phí đang khoá vẫn giữ giới hạn để hiển thị', () => {
    expect(resolveEntitlements({ subscription: sub('cancelled'), trialStartedAt: START, now }).limits).toEqual(PLAN_LIMITS);
  });
});

describe('getEntitlements', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('BILLING_ENABLED', 'true');
    mocks.getShopSubscription.mockResolvedValue(null);
    mocks.getOrCreateTrialStart.mockResolvedValue(START);
    mocks.getShopInstall.mockResolvedValue(null);
    delete process.env.BILLING_WHITELIST_ORG_IDS;
  });

  it('billing tắt: không giới hạn, không đọc DB', async () => {
    vi.stubEnv('BILLING_ENABLED', 'false');
    const e = await getEntitlements('123');
    expect(e).toBe(BILLING_OFF_ENTITLEMENTS);
    expect(e).toMatchObject({ enforced: false, status: PlanStatus.Unlimited, canEdit: true, limits: null });
    expect(mocks.getShopSubscription).not.toHaveBeenCalled();
    expect(mocks.getOrCreateTrialStart).not.toHaveBeenCalled();
  });

  it('whitelist (billing bật): không giới hạn, không đọc DB, không bao giờ khoá', async () => {
    process.env.BILLING_WHITELIST_ORG_IDS = '777';
    const e = await getEntitlements('777', at(400));
    expect(e).toBe(WHITELISTED_ENTITLEMENTS);
    expect(e).toMatchObject({ enforced: false, plan: PlanId.Paid, status: PlanStatus.Unlimited, canEdit: true, limits: null });
    expect(mocks.getShopSubscription).not.toHaveBeenCalled();
    expect(mocks.getOrCreateTrialStart).not.toHaveBeenCalled();
  });

  it('shop nội bộ trong danh sách cố định cũng được miễn', async () => {
    expect((await getEntitlements('200000883969')).enforced).toBe(false);
  });

  it('chưa có gói: dùng thử theo ngày bắt đầu (tạo lười nếu chưa có)', async () => {
    const e = await getEntitlements('123', at(2));
    expect(e).toMatchObject({ status: PlanStatus.Trialing, daysLeft: 12 });
    expect(mocks.getOrCreateTrialStart).toHaveBeenCalledWith('123');
  });

  it('có gói trả phí hợp lệ: không tạo dòng dùng thử', async () => {
    mocks.getShopSubscription.mockResolvedValue(sub('active'));
    const e = await getEntitlements('123', at(2));
    expect(e).toMatchObject({ status: PlanStatus.Active, plan: PlanId.Paid });
    expect(mocks.getOrCreateTrialStart).not.toHaveBeenCalled();
  });

  it('gói pending: rơi về dùng thử và đọc ngày bắt đầu', async () => {
    mocks.getShopSubscription.mockResolvedValue(sub('pending'));
    const e = await getEntitlements('123', at(2));
    expect(e.status).toBe(PlanStatus.Trialing);
    expect(mocks.getOrCreateTrialStart).toHaveBeenCalledTimes(1);
  });

  it('lỗi DB được ném ra, không âm thầm mở khoá', async () => {
    mocks.getShopSubscription.mockRejectedValue(new Error('db down'));
    await expect(getEntitlements('123')).rejects.toThrow('db down');
  });

  const install = (overrides: Record<string, unknown>) => ({
    org_id: '123',
    shop_name: null,
    shop_domain: null,
    primary_domain: null,
    owner_email: null,
    tags: [],
    installed_at: START.toISOString(),
    uninstalled_at: null,
    reinstall_count: 0,
    last_active_at: null,
    locked_at: null,
    lock_reason: null,
    trial_ends_override: null,
    comped: false,
    comped_note: null,
    ...overrides,
  });

  it('shop bị khoá từ Ops Hub: khoá chỉnh sửa, đứng trước cả gói trả phí', async () => {
    mocks.getShopInstall.mockResolvedValue(install({ locked_at: at(1).toISOString(), lock_reason: 'Không thanh toán' }));
    mocks.getShopSubscription.mockResolvedValue(sub('active'));
    const e = await getEntitlements('123', at(2));
    expect(e).toMatchObject({ enforced: true, status: PlanStatus.Locked, canEdit: false });
    expect(mocks.getOrCreateTrialStart).not.toHaveBeenCalled();
  });

  it('shop được miễn phí từ Ops Hub: không giới hạn như whitelist', async () => {
    mocks.getShopInstall.mockResolvedValue(install({ comped: true }));
    expect(await getEntitlements('123', at(400))).toBe(WHITELISTED_ENTITLEMENTS);
  });

  it('gia hạn dùng thử: dùng ngày hết hạn ghi đè thay cho 14 ngày', async () => {
    mocks.getShopInstall.mockResolvedValue(install({ trial_ends_override: at(30).toISOString() }));
    const e = await getEntitlements('123', at(20));
    expect(e).toMatchObject({ status: PlanStatus.Trialing, daysLeft: 10, canEdit: true, expiresAt: at(30).toISOString() });
  });

  it('chưa chạy migration danh bạ shop (đọc lỗi): bỏ qua ghi đè, vẫn tính quyền dùng bình thường', async () => {
    mocks.getShopInstall.mockRejectedValue(new Error('relation "shop_installs" does not exist'));
    const e = await getEntitlements('123', at(2));
    expect(e).toMatchObject({ status: PlanStatus.Trialing, canEdit: true });
  });
});
