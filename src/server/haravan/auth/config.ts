/**
 * Cấu hình cài app Haravan — đọc từ ENV ở MỘT chỗ.
 *
 * - Đọc lười (mỗi lần gọi) để test có thể đổi ENV giữa các ca.
 * - `assertHaravanAuthConfig()` gọi lúc server khởi động: thiếu biến → không start (lỗi lộ ngay, không chờ merchant cài app).
 */

/** Quyền app yêu cầu khi merchant cài. Thêm/bớt quyền chỉ sửa ở đây. */
export const HARAVAN_SCOPES = [
  'openid',
  'profile',
  'address',
  'email',
  'phone',
  'org',
  'userinfo',
  'grant_service',
  'web.write_contents',
  'web.read_contents',
  'com.write_products',
  'com.read_products',
  'com.read_shop',
  'web.write_script_tags',
  'web.read_script_tags',
  'wh_api',
].join(' ');

export const HARAVAN_AUTHORIZE_URL = 'https://accounts.haravan.com/connect/authorize';

/** Tên cookie session — đổi tên sẽ đăng xuất mọi merchant đang dùng. */
export const SESSION_COOKIE = 'wg_sid';
/** Express `maxAge` tính bằng MILI GIÂY. */
export const SESSION_COOKIE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
/** Refresh access token khi còn ít hơn khoảng này. */
export const TOKEN_REFRESH_SKEW_MS = 5 * 60 * 1000;

export interface HaravanAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  /** Nơi redirect về sau OAuth; mặc định '/'. */
  appOrigin: string;
  /** Cookie `Secure` khi chạy production (HTTPS). */
  secureCookies: boolean;
}

const ENV_KEYS = {
  clientId: 'HARAVAN_CLIENT_ID',
  clientSecret: 'HARAVAN_CLIENT_SECRET',
  redirectUri: 'HARAVAN_REDIRECT_URI',
} as const;

type RequiredKey = keyof typeof ENV_KEYS;

export function getHaravanAuthConfig(): HaravanAuthConfig {
  const env = (k: string) => process.env[k]?.trim() ?? '';
  return {
    clientId: env(ENV_KEYS.clientId),
    clientSecret: env(ENV_KEYS.clientSecret),
    redirectUri: env(ENV_KEYS.redirectUri),
    appOrigin: env('APP_ORIGIN') || '/',
    secureCookies: process.env.NODE_ENV === 'production',
  };
}

/** Tên biến ENV đang thiếu trong số `keys` (rỗng = đủ). */
export function missingHaravanEnv(
  cfg: HaravanAuthConfig,
  keys: RequiredKey[] = ['clientId', 'clientSecret', 'redirectUri'],
): string[] {
  return keys.filter((k) => !cfg[k]).map((k) => ENV_KEYS[k]);
}

export function assertHaravanAuthConfig(): HaravanAuthConfig {
  const cfg = getHaravanAuthConfig();
  const missing = missingHaravanEnv(cfg);
  if (missing.length) {
    throw new Error(`Thiếu biến môi trường cho cài app Haravan: ${missing.join(', ')}`);
  }
  return cfg;
}
