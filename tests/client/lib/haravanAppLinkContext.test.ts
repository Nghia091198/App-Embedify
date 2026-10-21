import { describe, expect, it } from 'vitest';
import { parseHaravanAppLinkContext } from '@/client/lib/haravanAppLinkContext';

describe('parseHaravanAppLinkContext', () => {
  it('parses product detail link', () => {
    expect(parseHaravanAppLinkContext('?product_id=1068004597')).toEqual({
      type: 'product',
      id: '1068004597',
    });
  });

  it('handles haravan placeholder value and reads embedded id from same param', () => {
    expect(parseHaravanAppLinkContext('?product_id={{id}}?id=1068004573&orgid=200000883969')).toEqual({
      type: 'product',
      id: '1068004573',
    });
  });

  it('parses article detail link with blog id', () => {
    expect(parseHaravanAppLinkContext('?article_id=123&blog_id=456')).toEqual({
      type: 'article',
      id: '123',
      blog_id: '456',
    });
  });

  it('handles article/page placeholders and fallback id params', () => {
    expect(parseHaravanAppLinkContext('?article_id={{id}}&id=321&blog_id=456')).toEqual({
      type: 'article',
      id: '321',
      blog_id: '456',
    });
    expect(parseHaravanAppLinkContext('?page_id={{id}}&id=789')).toEqual({
      type: 'page',
      id: '789',
    });
  });

  it('parses page detail link', () => {
    expect(parseHaravanAppLinkContext('?page_id=1004191902')).toEqual({
      type: 'page',
      id: '1004191902',
    });
  });

  it('parses generic content_type/content_id format', () => {
    expect(parseHaravanAppLinkContext('?content_type=product&content_id=999')).toEqual({
      type: 'product',
      id: '999',
    });
  });

  it('returns null for invalid params', () => {
    expect(parseHaravanAppLinkContext('?foo=bar')).toBeNull();
    expect(parseHaravanAppLinkContext('?type=abc&id=1')).toBeNull();
    expect(parseHaravanAppLinkContext('')).toBeNull();
  });
});
