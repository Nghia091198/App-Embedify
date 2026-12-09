// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearOrgSwitchMemory,
  isLoggedOutLanding,
  landedOnRequestedOrg,
  OrgLandingKind,
  readOrgSwitchMemory,
  rememberOrgSwitchAttempt,
  rememberOrgSwitchDeclined,
  requestedOrgOf,
  resolveOrgLanding,
} from '@/client/utils/orgLanding';

const NO_MEMORY = { attempted: null, declined: null };
const SHOP_A = '1000409857';
const SHOP_B = '200000883969';

describe('resolveOrgLanding — mở app từ shop A khi đang đăng nhập shop B', () => {
  it('không có orgid trên URL hoặc trùng shop đang đăng nhập: vào app bình thường', () => {
    expect(resolveOrgLanding('', SHOP_B, NO_MEMORY).kind).toBe(OrgLandingKind.Ready);
    expect(resolveOrgLanding(`?orgid=${SHOP_B}&product_id=1`, SHOP_B, NO_MEMORY).kind).toBe(OrgLandingKind.Ready);
  });

  it('lệch shop lần đầu: cấp quyền lại cho đúng shop trên URL', () => {
    expect(resolveOrgLanding(`?orgid=${SHOP_A}`, SHOP_B, NO_MEMORY)).toEqual({
      kind: OrgLandingKind.Reauthorize,
      requestedOrg: SHOP_A,
    });
  });

  it('đã cấp quyền lại mà vẫn lệch: dừng, hỏi người dùng (không lặp vô hạn)', () => {
    expect(resolveOrgLanding(`?orgid=${SHOP_A}`, SHOP_B, { attempted: SHOP_A, declined: null })).toEqual({
      kind: OrgLandingKind.Mismatch,
      requestedOrg: SHOP_A,
    });
  });

  it('người dùng chọn tiếp tục với shop hiện tại: vào app, không hỏi lại', () => {
    expect(resolveOrgLanding(`?orgid=${SHOP_A}`, SHOP_B, { attempted: SHOP_A, declined: SHOP_A }).kind).toBe(
      OrgLandingKind.Ready,
    );
  });

  it('lần thử trước cho shop khác không chặn lần cấp quyền cho shop mới', () => {
    expect(resolveOrgLanding(`?orgid=${SHOP_A}`, SHOP_B, { attempted: '999', declined: null }).kind).toBe(
      OrgLandingKind.Reauthorize,
    );
  });
});

describe('orgLanding — tiện ích', () => {
  beforeEach(() => window.sessionStorage.clear());

  it('đọc orgid, nhận biết trang sau đăng xuất, nhận biết đã vào đúng shop', () => {
    expect(requestedOrgOf('?orgid=%20123%20')).toBe('123');
    expect(requestedOrgOf('?orgid=')).toBeNull();
    expect(isLoggedOutLanding('?logged_out=1')).toBe(true);
    expect(isLoggedOutLanding('?logged_out=0')).toBe(false);
    expect(landedOnRequestedOrg(`?orgid=${SHOP_A}`, SHOP_A)).toBe(true);
    expect(landedOnRequestedOrg(`?orgid=${SHOP_A}`, SHOP_B)).toBe(false);
    expect(landedOnRequestedOrg('', SHOP_B)).toBe(true);
  });

  it('nhớ lần thử và lựa chọn trong tab, xoá được', () => {
    rememberOrgSwitchAttempt(SHOP_A);
    rememberOrgSwitchDeclined(SHOP_A);
    expect(readOrgSwitchMemory()).toEqual({ attempted: SHOP_A, declined: SHOP_A });
    clearOrgSwitchMemory();
    expect(readOrgSwitchMemory()).toEqual(NO_MEMORY);
  });
});
