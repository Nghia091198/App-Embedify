import { describe, expect, it } from 'vitest';
import { BILLING_OFF_ENTITLEMENTS, resolveEntitlements, WHITELISTED_ENTITLEMENTS } from '@/server/billing/entitlements';
import type { ShopInstallRow } from '@/server/db/shopInstalls';
import { buildShopState, opsStatusOf } from '@/server/opsHub/shopState';
import { OpsShopStatus } from '@/shared/constants/opsHub';
import { MS_PER_DAY, PLAN_PRICE_VND, TRIAL_DAYS } from '@/shared/constants/plans';

const START = new Date('2026-12-01T00:00:00.000Z');

function install(overrides: Partial<ShopInstallRow> = {}): ShopInstallRow {
  return {
    org_id: '200',
    shop_name: 'TYT Kid',
    shop_domain: 'tyt-kid.myharavan.com',
    primary_domain: null,
    owner_email: 'owner@tytkid.vn',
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
  };
}

const sub = (status: string, expires = '2027-02-01T00:00:00.000Z') => ({ plan: 'x', status, expires_at: expires, raw_payload: { price: PLAN_PRICE_VND } });
const at = (days: number) => new Date(START.getTime() + days * MS_PER_DAY);

describe('trạng thái shop gửi Ops Hub', () => {
  it('đã gỡ app đứng trước mọi trạng thái khác', () => {
    expect(opsStatusOf(install({ uninstalled_at: at(3).toISOString() }), resolveEntitlements({ subscription: sub('active'), trialStartedAt: START, now: at(5) }))).toBe(
      OpsShopStatus.Uninstalled,
    );
  });

  it('thứ tự: khoá > miễn phí > trả phí > dùng thử > hết hạn', () => {
    const locked = resolveEntitlements({ subscription: sub('active'), trialStartedAt: START, now: at(1), overrides: { lockedAt: at(1), trialEndsOverride: null, comped: true } });
    expect(opsStatusOf(install(), locked)).toBe(OpsShopStatus.Locked);
    expect(opsStatusOf(install(), WHITELISTED_ENTITLEMENTS)).toBe(OpsShopStatus.Comped);
    expect(opsStatusOf(install(), BILLING_OFF_ENTITLEMENTS)).toBe(OpsShopStatus.Comped);
    expect(opsStatusOf(install(), resolveEntitlements({ subscription: sub('active'), trialStartedAt: START, now: at(1) }))).toBe(OpsShopStatus.Paid);
    expect(opsStatusOf(install(), resolveEntitlements({ subscription: null, trialStartedAt: START, now: at(1) }))).toBe(OpsShopStatus.Trial);
    expect(opsStatusOf(install(), resolveEntitlements({ subscription: null, trialStartedAt: START, now: at(TRIAL_DAYS + 1) }))).toBe(OpsShopStatus.Expired);
    expect(opsStatusOf(install(), resolveEntitlements({ subscription: sub('cancelled'), trialStartedAt: START, now: at(1) }))).toBe(OpsShopStatus.Expired);
  });

  it('dùng thử: có ngày hết hạn dùng thử, không có giá; link admin theo domain shop', () => {
    const state = buildShopState({
      install: install(),
      entitlements: resolveEntitlements({ subscription: null, trialStartedAt: START, now: at(2) }),
      adminAppPath: '/admin/apps/embedify',
    });
    expect(state).toMatchObject({
      org_id: '200',
      shop_name: 'TYT Kid',
      status: OpsShopStatus.Trial,
      trial_ends_at: at(TRIAL_DAYS).toISOString(),
      paid_until: null,
      price_vnd: null,
      comped: false,
      admin_url: 'https://tyt-kid.myharavan.com/admin/apps/embedify',
    });
  });

  it('trả phí: có hạn trả phí và giá; gia hạn dùng thử thì lấy ngày ghi đè', () => {
    const paid = buildShopState({ install: install(), entitlements: resolveEntitlements({ subscription: sub('active'), trialStartedAt: START, now: at(2) }), adminAppPath: '/admin/apps' });
    expect(paid).toMatchObject({ status: OpsShopStatus.Paid, paid_until: '2027-02-01T00:00:00.000Z', price_vnd: PLAN_PRICE_VND, trial_ends_at: null });
    const extended = buildShopState({
      install: install({ trial_ends_override: at(40).toISOString() }),
      entitlements: resolveEntitlements({ subscription: null, trialStartedAt: START, now: at(20), overrides: { lockedAt: null, trialEndsOverride: at(40), comped: false } }),
      adminAppPath: '/admin/apps',
    });
    expect(extended).toMatchObject({ status: OpsShopStatus.Trial, trial_ends_at: at(40).toISOString() });
  });

  it('không có domain thì không có link admin', () => {
    const state = buildShopState({ install: install({ shop_domain: null }), entitlements: WHITELISTED_ENTITLEMENTS, adminAppPath: '/admin/apps' });
    expect(state.admin_url).toBeNull();
  });
});
