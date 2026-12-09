import { api } from '@/client/lib/apiClient';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import { OAUTH_ERROR_PARAM } from '@/shared/constants/oauthErrors';
import { LOGGED_OUT_PARAM, LOGGED_OUT_VALUE } from '@/shared/constants/orgSession';
import type { AuthMeResponse } from '@/shared/types/adminApi';

/** Phiên đăng nhập merchant (OAuth Haravan). */

export const AUTH_ME_PATH = ApiRoute.AuthMe;
const AUTH_INSTALL_PATH = ApiRoute.AuthInstall;

export function getCurrentMerchant(signal?: AbortSignal) {
  return api.get<AuthMeResponse>(AUTH_ME_PATH, { signal });
}

export function logout() {
  return api.post<{ ok: boolean }>(ApiRoute.AuthLogout);
}

export const LOGGED_OUT_LANDING = `/?${new URLSearchParams({ [LOGGED_OUT_PARAM]: LOGGED_OUT_VALUE }).toString()}`;

/** Không kèm orgid → Haravan cho chọn shop trên trang cấp quyền. */
export const SWITCH_SHOP_URL = AUTH_INSTALL_PATH;

/** Mã lỗi OAuth server gắn vào URL khi cấp quyền thất bại. */
export function readOAuthError(search: string): string | null {
  return new URLSearchParams(search).get(OAUTH_ERROR_PARAM);
}

/** URL bắt đầu cấp quyền — giữ query hiện tại (deep link tới nội dung) nhưng bỏ lỗi OAuth cũ. */
export function buildInstallUrl(search: string): string {
  const qs = new URLSearchParams(search);
  qs.delete(OAUTH_ERROR_PARAM);
  qs.delete(LOGGED_OUT_PARAM);
  const query = qs.toString();
  return query ? `${AUTH_INSTALL_PATH}?${query}` : AUTH_INSTALL_PATH;
}
