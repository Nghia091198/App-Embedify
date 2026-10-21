import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildAppViewSearch,
  navigateAppView,
  parseAppViewFromSearch,
  peekRememberedContentSearch,
  rememberContentSearch,
} from '@/client/lib/appViewQuery.js';

describe('parseAppViewFromSearch', () => {
  it('mặc định content khi không có view', () => {
    expect(parseAppViewFromSearch('?product_id=1&orgid=2')).toBe('content');
  });

  it('đọc view settings/history/about', () => {
    expect(parseAppViewFromSearch('?view=history&orgid=1')).toBe('history');
    expect(parseAppViewFromSearch('?view=settings')).toBe('settings');
    expect(parseAppViewFromSearch('?view=about')).toBe('about');
  });
});

describe('buildAppViewSearch', () => {
  it('history — set view, bỏ pointer nội dung', () => {
    expect(
      buildAppViewSearch('?orgid=1&type=article&content_type=article&id=10&article_id=10', 'history'),
    ).toBe('?orgid=1&view=history');
  });

  it('content — giữ deep link product', () => {
    const next = buildAppViewSearch('?orgid=1&view=history', 'content', {
      type: 'product',
      id: '99',
    });
    expect(next).toContain('product_id=99');
    expect(next).not.toContain('view=history');
  });
});

function stubSessionStorage() {
  const bag = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => bag.get(k) ?? null,
    setItem: (k: string, v: string) => {
      bag.set(k, v);
    },
    removeItem: (k: string) => {
      bag.delete(k);
    },
    clear: () => bag.clear(),
  });
}

describe('rememberContentSearch', () => {
  beforeEach(() => {
    stubSessionStorage();
  });

  it('không nhớ URL chỉ có type/content_type (không có id)', () => {
    rememberContentSearch('?type=article&content_type=article');
    expect(peekRememberedContentSearch()).toBeNull();
  });

  it('nhớ search content khi rời tab', () => {
    rememberContentSearch('?orgid=1&product_id=99');
    expect(peekRememberedContentSearch()).toBe('?orgid=1&product_id=99');
    const next = buildAppViewSearch(peekRememberedContentSearch()!, 'content', {
      type: 'product',
      id: '99',
    });
    expect(next).toContain('product_id=99');
  });
});

describe('navigateAppView', () => {
  beforeEach(() => {
    stubSessionStorage();
  });

  it('trả search mới cho history', () => {
    const next = navigateAppView('history', {
      fromSearch: '?orgid=1&article_id=5',
      rememberContentBeforeLeave: true,
    });
    expect(next).toBe('?orgid=1&view=history');
    expect(peekRememberedContentSearch()).toBe('?orgid=1&article_id=5');
  });
});
