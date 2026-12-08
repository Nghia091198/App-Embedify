import { describe, expect, it } from 'vitest';
import {
  applyContentListQuery,
  CONTENT_LIST_PARAMS,
  DEFAULT_CONTENT_LIST_QUERY,
  hasActiveContentListFilter,
  isCanonicalContentListSearch,
  parseContentListQuery,
} from '@/client/app/contentListQuery';

describe('parseContentListQuery', () => {
  it('không có tham số thì dùng mặc định', () => {
    expect(parseContentListQuery('')).toEqual({ q: '', status: undefined, page: 1, pageSize: 20 });
    expect(parseContentListQuery('?orgid=1')).toEqual(DEFAULT_CONTENT_LIST_QUERY);
  });

  it('đọc q, status, page', () => {
    expect(parseContentListQuery('?q=%C3%A1o%20thun&status=configured&page=3')).toEqual({
      q: 'áo thun',
      status: 'configured',
      page: 3,
      pageSize: 20,
    });
    expect(parseContentListQuery('?status=empty').status).toBe('empty');
  });

  it('cắt khoảng trắng q và giới hạn 200 ký tự', () => {
    expect(parseContentListQuery('?q=%20%20abc%20').q).toBe('abc');
    expect(parseContentListQuery(`?q=${'a'.repeat(300)}`).q).toHaveLength(200);
  });

  it('status sai thì bỏ qua', () => {
    for (const status of ['all', '', 'CONFIGURED', 'configured,empty']) {
      expect(parseContentListQuery(`?status=${status}`).status).toBeUndefined();
    }
  });

  it('page sai thì về 1', () => {
    for (const page of ['0', '-1', 'abc', '2.5', '', '10000', '99999', '1e2', ' ']) {
      expect(parseContentListQuery(`?page=${page}`).page).toBe(1);
    }
    expect(parseContentListQuery('?page=1000').page).toBe(1000);
    expect(parseContentListQuery('?page=1070').page).toBe(1070);
    expect(parseContentListQuery('?page=9999').page).toBe(9999);
    expect(parseContentListQuery('?page=007').page).toBe(7);
  });

  it('tham số lặp lấy giá trị đầu tiên', () => {
    expect(parseContentListQuery('?page=2&page=5').page).toBe(2);
  });
});

describe('applyContentListQuery', () => {
  it('giá trị mặc định thì bỏ khỏi URL', () => {
    expect(applyContentListQuery('?q=a&status=empty&page=4', DEFAULT_CONTENT_LIST_QUERY)).toBe('');
  });

  it('ghi q, status, page', () => {
    expect(applyContentListQuery('', { q: 'áo', status: 'configured', page: 2, pageSize: 20 })).toBe(
      '?q=%C3%A1o&status=configured&page=2',
    );
  });

  it('giữ tham số khác và giữ vị trí tham số đã có', () => {
    expect(applyContentListQuery('?q=cu&orgid=7&shop=a.example', { q: 'moi', status: undefined, page: 1, pageSize: 20 })).toBe(
      '?q=moi&orgid=7&shop=a.example',
    );
  });

  it('q chỉ có khoảng trắng thì bỏ', () => {
    expect(applyContentListQuery('?q=abc', { q: '   ', status: undefined, page: 1, pageSize: 20 })).toBe('');
  });

  it('page 1 không ghi ra URL', () => {
    expect(applyContentListQuery('?page=3', { q: '', status: undefined, page: 1, pageSize: 20 })).toBe('');
  });

  it('parse rồi apply cho kết quả ổn định', () => {
    const search = '?orgid=1&q=%C3%A1o&status=empty&page=2';
    expect(applyContentListQuery(search, parseContentListQuery(search))).toBe(search);
  });
});

describe('isCanonicalContentListSearch', () => {
  it('URL chuẩn', () => {
    expect(isCanonicalContentListSearch('')).toBe(true);
    expect(isCanonicalContentListSearch('?orgid=1')).toBe(true);
    expect(isCanonicalContentListSearch('?q=abc&status=empty&page=2')).toBe(true);
  });

  it('URL có giá trị sai hoặc thừa cần chuẩn hoá', () => {
    expect(isCanonicalContentListSearch('?status=all')).toBe(false);
    expect(isCanonicalContentListSearch('?page=0')).toBe(false);
    expect(isCanonicalContentListSearch('?page=1')).toBe(false);
    expect(isCanonicalContentListSearch('?q=')).toBe(false);
    expect(isCanonicalContentListSearch('?q=%20abc')).toBe(false);
    expect(isCanonicalContentListSearch('?page=007')).toBe(false);
  });
});

describe('pageSize trên URL (tham số size)', () => {
  it('đọc size hợp lệ, size sai thì về 20', () => {
    expect(parseContentListQuery('?size=50').pageSize).toBe(50);
    expect(parseContentListQuery('?size=100').pageSize).toBe(100);
    for (const size of ['30', '0', 'abc', '', '200', '-20']) {
      expect(parseContentListQuery(`?size=${size}`).pageSize).toBe(20);
    }
  });

  it('size 20 không ghi ra URL, size khác thì ghi', () => {
    expect(applyContentListQuery('?size=50', { ...DEFAULT_CONTENT_LIST_QUERY, pageSize: 20 })).toBe('');
    expect(applyContentListQuery('', { ...DEFAULT_CONTENT_LIST_QUERY, pageSize: 100 })).toBe('?size=100');
  });

  it('URL có size sai hoặc size=20 cần chuẩn hoá', () => {
    expect(isCanonicalContentListSearch('?size=50')).toBe(true);
    expect(isCanonicalContentListSearch('?size=20')).toBe(false);
    expect(isCanonicalContentListSearch('?size=33')).toBe(false);
  });

  it('size không tính là bộ lọc', () => {
    expect(hasActiveContentListFilter({ ...DEFAULT_CONTENT_LIST_QUERY, pageSize: 100 })).toBe(false);
  });
});

describe('hasActiveContentListFilter', () => {
  it('có q hoặc status là đang lọc, page không tính', () => {
    expect(hasActiveContentListFilter({ q: 'a', status: undefined, page: 1, pageSize: 20 })).toBe(true);
    expect(hasActiveContentListFilter({ q: '', status: 'empty', page: 1, pageSize: 20 })).toBe(true);
    expect(hasActiveContentListFilter({ q: '', status: undefined, page: 5, pageSize: 20 })).toBe(false);
  });
});

describe('CONTENT_LIST_PARAMS', () => {
  it('khoá tên tham số trên URL', () => {
    expect([...CONTENT_LIST_PARAMS].sort()).toEqual(['page', 'q', 'size', 'status']);
  });
});
