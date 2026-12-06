import { describe, expect, it, vi } from 'vitest';

vi.mock('@/client/services/contentsService', () => ({ listContentsByType: vi.fn() }));

import { CONTENT_LIST_KEY_PREFIX, contentListKey } from '@/client/hooks/useContentList';

describe('contentListKey', () => {
  const base = { q: '', status: undefined, page: 1, pageSize: 20 };

  it('bắt đầu bằng tiền tố để huỷ cache theo nhóm', () => {
    expect(contentListKey({ type: 'article', query: base }).startsWith(CONTENT_LIST_KEY_PREFIX)).toBe(true);
  });

  it('khác loại, từ khoá, trạng thái hoặc trang thì khác khoá', () => {
    const keys = new Set([
      contentListKey({ type: 'article', query: base }),
      contentListKey({ type: 'page', query: base }),
      contentListKey({ type: 'article', query: { ...base, q: 'son' } }),
      contentListKey({ type: 'article', query: { ...base, status: 'empty' } }),
      contentListKey({ type: 'article', query: { ...base, page: 2 } }),
      contentListKey({ type: 'article', query: { ...base, pageSize: 50 } }),
    ]);
    expect(keys.size).toBe(6);
  });

  it('cùng tham số thì cùng khoá', () => {
    expect(contentListKey({ type: 'page', query: { ...base } })).toBe(contentListKey({ type: 'page', query: { ...base } }));
  });
});
