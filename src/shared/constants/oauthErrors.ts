/**
 * Lỗi cấp quyền OAuth — server gắn vào URL (`?auth_error=<code>`) khi redirect về app, client hiển thị cho merchant.
 * Haravan cũng có thể gửi mã chuẩn OAuth của chính nó (vd. `access_denied`) → xem HARAVAN_OAUTH_ERROR_MESSAGES.
 */
export const OAuthErrorCode = {
  MissingParams: 'missing_params',
  InvalidState: 'invalid_state',
  TokenExchangeFailed: 'token_exchange_failed',
  NonceMismatch: 'nonce_mismatch',
  NoIdToken: 'no_id_token',
  NoSub: 'no_sub',
  IdentityMismatch: 'identity_mismatch',
  SessionSaveFailed: 'session_save_failed',
  CallbackFailed: 'callback_failed',
} as const;

export type OAuthErrorCode = (typeof OAuthErrorCode)[keyof typeof OAuthErrorCode];

/** Tên tham số URL chứa mã lỗi. */
export const OAUTH_ERROR_PARAM = 'auth_error';

const TRY_AGAIN = 'Vui lòng bấm “Thử cấp quyền lại”.';

const APP_OAUTH_ERROR_MESSAGES: Record<OAuthErrorCode, string> = {
  [OAuthErrorCode.MissingParams]: `Haravan không gửi đủ thông tin cấp quyền. ${TRY_AGAIN}`,
  [OAuthErrorCode.InvalidState]: `Phiên cấp quyền đã hết hạn hoặc được mở ở tab khác. ${TRY_AGAIN}`,
  [OAuthErrorCode.TokenExchangeFailed]: `Không xác nhận được quyền truy cập với Haravan. ${TRY_AGAIN}`,
  [OAuthErrorCode.NonceMismatch]: `Phiên cấp quyền không khớp. ${TRY_AGAIN}`,
  [OAuthErrorCode.NoIdToken]: `Haravan không trả về thông tin tài khoản. ${TRY_AGAIN}`,
  [OAuthErrorCode.NoSub]: `Haravan không trả về thông tin tài khoản. ${TRY_AGAIN}`,
  [OAuthErrorCode.IdentityMismatch]: `Thông tin tài khoản không khớp. ${TRY_AGAIN}`,
  [OAuthErrorCode.SessionSaveFailed]: 'Không lưu được phiên đăng nhập. Vui lòng thử lại sau ít phút.',
  [OAuthErrorCode.CallbackFailed]: 'Đã có lỗi khi cấp quyền. Vui lòng thử lại sau ít phút.',
};

/** Mã lỗi chuẩn OAuth do Haravan gửi (không do app đặt). */
const HARAVAN_OAUTH_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  access_denied: 'Bạn đã từ chối cấp quyền cho ứng dụng. Ứng dụng cần quyền này để hoạt động.',
  login_required: `Bạn cần đăng nhập Haravan. ${TRY_AGAIN}`,
  consent_required: `Bạn cần đồng ý cấp quyền cho ứng dụng. ${TRY_AGAIN}`,
  server_error: 'Haravan đang gặp sự cố. Vui lòng thử lại sau ít phút.',
  temporarily_unavailable: 'Haravan đang gặp sự cố. Vui lòng thử lại sau ít phút.',
};

const UNKNOWN_OAUTH_ERROR_MESSAGE = `Cấp quyền không thành công. ${TRY_AGAIN}`;

export function isOAuthErrorCode(value: string): value is OAuthErrorCode {
  return Object.prototype.hasOwnProperty.call(APP_OAUTH_ERROR_MESSAGES, value);
}

/** Câu thông báo tiếng Việt cho merchant. Mã lạ → câu chung (vẫn hiển thị mã riêng để hỗ trợ tra cứu). */
export function oauthErrorMessage(code: string): string {
  if (isOAuthErrorCode(code)) return APP_OAUTH_ERROR_MESSAGES[code];
  if (Object.prototype.hasOwnProperty.call(HARAVAN_OAUTH_ERROR_MESSAGES, code)) {
    return HARAVAN_OAUTH_ERROR_MESSAGES[code];
  }
  return UNKNOWN_OAUTH_ERROR_MESSAGE;
}
