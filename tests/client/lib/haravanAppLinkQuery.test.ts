import { describe, expect, it } from 'vitest';
import { buildHaravanAppLinkSearch } from '@/client/lib/haravanAppLinkQuery';

describe('buildHaravanAppLinkSearch', () => {
  it('keeps unrelated params and sets product params', () => {
    expect(
      buildHaravanAppLinkSearch('?orgid=200000883969&locale=vi', {
        type: 'product',
        id: '1068004573',
      }),
    ).toBe(
      '?orgid=200000883969&locale=vi&type=product&content_type=product&id=1068004573&content_id=1068004573&product_id=1068004573',
    );
  });

  it('switches from product to article and updates keys', () => {
    expect(
      buildHaravanAppLinkSearch(
        '?orgid=1&type=product&content_type=product&id=10&content_id=10&product_id=10',
        {
          type: 'article',
          id: '200',
          blog_id: '300',
        },
      ),
    ).toBe(
      '?orgid=1&type=article&content_type=article&id=200&content_id=200&article_id=200&blog_id=300',
    );
  });

  it('sets type only when no selected id', () => {
    expect(buildHaravanAppLinkSearch('?orgid=1&locale=vi&id=10', { type: 'page' })).toBe(
      '?orgid=1&locale=vi&type=page&content_type=page',
    );
  });

  it('strips view/tab when syncing content pointer', () => {
    expect(
      buildHaravanAppLinkSearch('?view=history&orgid=1', {
        type: 'product',
        id: '9',
      }),
    ).toBe(
      '?orgid=1&type=product&content_type=product&id=9&content_id=9&product_id=9',
    );
  });
});
