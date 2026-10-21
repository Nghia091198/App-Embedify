import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isOAuthCallbackPath,
  normalizeOAuthCallbackBody,
  parseOAuthCallbackRawBody,
} from '@/server/haravan/auth/callbackBody';
import { assertHaravanAuthConfig, getHaravanAuthConfig, missingHaravanEnv } from '@/server/haravan/auth/config';

describe('callbackBody', () => {
  it('cả 2 Redirect URI đã đăng ký đều được nhận', () => {
    expect(isOAuthCallbackPath('/api/haravan/oauth/callback')).toBe(true);
    expect(isOAuthCallbackPath('/api/auth/callback')).toBe(true);
    expect(isOAuthCallbackPath('/api/auth/me')).toBe(false);
  });

  it('parse urlencoded và JSON (JSON trước đây bị đọc thành 1 key rác)', () => {
    expect(parseOAuthCallbackRawBody('code=a&state=b')).toEqual({ code: 'a', state: 'b' });
    expect(parseOAuthCallbackRawBody('{"code":"a","n":1}')).toEqual({ code: 'a', n: '1' });
    expect(parseOAuthCallbackRawBody('   ')).toEqual({});
  });

  it('chuẩn hoá key khác casing', () => {
    expect(normalizeOAuthCallbackBody({ Code: 'c', IdToken: 't', STATE: 's' })).toEqual({
      code: 'c',
      id_token: 't',
      state: 's',
      error: undefined,
      error_description: undefined,
    });
  });
});

describe('config', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('assert nêu đủ tên biến đang thiếu', () => {
    vi.stubEnv('HARAVAN_CLIENT_ID', 'cid');
    vi.stubEnv('HARAVAN_CLIENT_SECRET', '');
    vi.stubEnv('HARAVAN_REDIRECT_URI', '');
    expect(() => assertHaravanAuthConfig()).toThrow('HARAVAN_CLIENT_SECRET, HARAVAN_REDIRECT_URI');
  });

  it('đủ biến → không lỗi; APP_ORIGIN mặc định "/"', () => {
    vi.stubEnv('HARAVAN_CLIENT_ID', 'cid');
    vi.stubEnv('HARAVAN_CLIENT_SECRET', 'sec');
    vi.stubEnv('HARAVAN_REDIRECT_URI', 'https://x/cb');
    vi.stubEnv('APP_ORIGIN', '');
    expect(missingHaravanEnv(getHaravanAuthConfig())).toEqual([]);
    expect(assertHaravanAuthConfig().appOrigin).toBe('/');
  });
});
