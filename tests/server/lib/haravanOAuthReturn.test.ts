import { describe, expect, it } from 'vitest';
import {
  buildOAuthReturnSearchFromQuery,
  buildPostOAuthRedirectUrl,
  oauthReturnCookieValue,
} from '@/server/lib/haravanOAuthReturn.js';

describe('buildOAuthReturnSearchFromQuery', () => {
  it('giữ product_id và orgid, bỏ auth_error', () => {
    expect(
      buildOAuthReturnSearchFromQuery({
        product_id: '1068004597',
        orgid: '200000883969',
        locale: 'vi',
        auth_error: 'denied',
      }),
    ).toBe('?product_id=1068004597&orgid=200000883969&locale=vi');
  });

  it('giữ article_id + blog_id', () => {
    expect(
      buildOAuthReturnSearchFromQuery({
        article_id: '123',
        blog_id: '456',
        orgid: '1',
      }),
    ).toBe('?article_id=123&blog_id=456&orgid=1');
  });

  it('trả rỗng khi không còn param hữu ích', () => {
    expect(buildOAuthReturnSearchFromQuery({ auth_error: 'x' })).toBe('');
    expect(buildOAuthReturnSearchFromQuery({})).toBe('');
  });
});

describe('buildPostOAuthRedirectUrl', () => {
  it('khôi phục deep link sau OAuth thành công', () => {
    expect(
      buildPostOAuthRedirectUrl('https://app.embedify.dev', '?product_id=99&orgid=1'),
    ).toBe('https://app.embedify.dev?product_id=99&orgid=1');
  });

  it('gộp auth_error với query đã lưu', () => {
    expect(
      buildPostOAuthRedirectUrl('https://app.embedify.dev', '?product_id=99', {
        auth_error: 'invalid_state',
      }),
    ).toBe('https://app.embedify.dev?product_id=99&auth_error=invalid_state');
  });

  it('chỉ APP_ORIGIN khi không có return search', () => {
    expect(buildPostOAuthRedirectUrl('https://app.embedify.dev', '')).toBe('https://app.embedify.dev');
  });
});

describe('oauthReturnCookieValue', () => {
  it('bỏ dấu ? đầu cho cookie value', () => {
    expect(oauthReturnCookieValue('?product_id=1')).toBe('product_id=1');
  });
});
