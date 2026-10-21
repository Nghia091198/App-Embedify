import { api } from '@/client/lib/apiClient';
import type { AuthMeResponse } from '@/shared/types/adminApi';

/** Phiên đăng nhập merchant (OAuth Haravan). Path /api/auth/* là hợp đồng với Haravan Partners — không đổi. */

export const AUTH_ME_PATH = '/api/auth/me';
const AUTH_INSTALL_PATH = '/api/auth/install';
const OAUTH_ERROR_PARAM = 'auth_error';

export function getCurrentMerchant(signal?: AbortSignal) {
  return api.get<AuthMeResponse>(AUTH_ME_PATH, { signal });
}

/** Mã lỗi OAuth server gắn vào URL khi cấp quyền thất bại. */
export function readOAuthError(search: string): string | null {
  return new URLSearchParams(search).get(OAUTH_ERROR_PARAM);
}

/** URL bắt đầu cấp quyền — giữ query hiện tại (deep link tới nội dung) nhưng bỏ lỗi OAuth cũ. */
export function buildInstallUrl(search: string): string {
  const qs = new URLSearchParams(search);
  qs.delete(OAUTH_ERROR_PARAM);
  const query = qs.toString();
  return query ? `${AUTH_INSTALL_PATH}?${query}` : AUTH_INSTALL_PATH;
}
