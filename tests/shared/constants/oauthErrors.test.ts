import { describe, expect, it } from 'vitest';
import {
  isOAuthErrorCode,
  OAUTH_ERROR_PARAM,
  OAuthErrorCode,
  oauthErrorMessage,
} from '@/shared/constants/oauthErrors';

const UNKNOWN = oauthErrorMessage('ma_khong_ton_tai');

describe('OAuthErrorCode', () => {
  it('giá trị mã và tên tham số URL không đổi (server gắn vào redirect)', () => {
    expect(OAUTH_ERROR_PARAM).toBe('auth_error');
    expect(Object.values(OAuthErrorCode).sort()).toEqual(
      [
        'callback_failed',
        'identity_mismatch',
        'invalid_state',
        'missing_params',
        'no_id_token',
        'no_sub',
        'nonce_mismatch',
        'session_save_failed',
        'token_exchange_failed',
      ].sort(),
    );
  });

  it('mọi mã của app đều có thông báo riêng (không rơi vào câu chung)', () => {
    for (const code of Object.values(OAuthErrorCode)) {
      expect(isOAuthErrorCode(code)).toBe(true);
      expect(oauthErrorMessage(code)).not.toBe(UNKNOWN);
    }
  });
});

describe('oauthErrorMessage', () => {
  it('mã chuẩn OAuth do Haravan gửi', () => {
    expect(oauthErrorMessage('access_denied')).toContain('từ chối cấp quyền');
    expect(oauthErrorMessage('server_error')).toContain('Haravan đang gặp sự cố');
  });

  it('mã lạ → câu chung', () => {
    expect(UNKNOWN).toContain('Cấp quyền không thành công');
    expect(oauthErrorMessage('')).toBe(UNKNOWN);
  });

  it('không trả thuộc tính prototype khi mã là toString / constructor / __proto__', () => {
    for (const code of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) {
      expect(isOAuthErrorCode(code)).toBe(false);
      expect(oauthErrorMessage(code)).toBe(UNKNOWN);
    }
  });
});
