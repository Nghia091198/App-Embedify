import { describe, expect, it } from 'vitest';
import { parseHaravanAppLinkContext } from '@/client/lib/haravanAppLinkContext.js';
import {
  buildOAuthReturnSearchFromQuery,
  buildPostOAuthRedirectUrl,
  oauthReturnCookieValue,
} from '@/server/haravan/auth/returnUrl.js';

/** Luồng: Haravan auto-open → chưa quyền → install → OAuth → redirect về đúng SP. */
describe('Haravan app link OAuth return flow', () => {
  it('install query → cookie → post-OAuth URL → parse deep link product', () => {
    const installQuery = {
      product_id: '1068004597',
      orgid: '200000883969',
      locale: 'vi',
    };
    const returnSearch = buildOAuthReturnSearchFromQuery(installQuery);
    expect(returnSearch).toBe('?product_id=1068004597&orgid=200000883969&locale=vi');

    const cookieValue = oauthReturnCookieValue(returnSearch);
    expect(cookieValue).toBe('product_id=1068004597&orgid=200000883969&locale=vi');

    const afterAuth = buildPostOAuthRedirectUrl('https://app.embedify.dev', `?${cookieValue}`);
    expect(afterAuth).toBe('https://app.embedify.dev?product_id=1068004597&orgid=200000883969&locale=vi');

    const ctx = parseHaravanAppLinkContext(new URL(afterAuth).search);
    expect(ctx).toEqual({ type: 'product', id: '1068004597' });
  });

  it('article deep link qua OAuth', () => {
    const returnSearch = buildOAuthReturnSearchFromQuery({
      article_id: '321',
      blog_id: '10',
      orgid: '1',
    });
    const afterAuth = buildPostOAuthRedirectUrl('https://app.embedify.dev', returnSearch);
    const ctx = parseHaravanAppLinkContext(new URL(afterAuth).search);
    expect(ctx).toEqual({ type: 'article', id: '321', blog_id: '10' });
  });
});
