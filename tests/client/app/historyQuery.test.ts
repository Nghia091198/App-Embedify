import { describe, expect, it } from 'vitest';
import {
  applyHistoryQuery,
  hasActiveHistoryFilter,
  isCanonicalHistorySearch,
  parseHistoryQuery,
} from '@/client/app/historyQuery';

describe('parseHistoryQuery', () => {
  it('mặc định range 7d, không lọc', () => {
    expect(parseHistoryQuery('')).toEqual({ type: undefined, user: undefined, range: '7d' });
  });

  it('đọc giá trị hợp lệ', () => {
    expect(parseHistoryQuery('?type=page&user=sub%3Aabc&range=90d')).toEqual({ type: 'page', user: 'sub:abc', range: '90d' });
  });

  it('bỏ giá trị sai', () => {
    expect(parseHistoryQuery('?type=articles&user=abc&range=1y')).toEqual({ type: undefined, user: undefined, range: '7d' });
    expect(parseHistoryQuery(`?user=sub:${'x'.repeat(200)}`).user).toBeUndefined();
  });
});

describe('applyHistoryQuery', () => {
  it('không ghi range mặc định, giữ tham số khác', () => {
    expect(applyHistoryQuery('?orgid=1&range=30d', { type: 'article', user: undefined, range: '7d' })).toBe('?orgid=1&type=article');
  });

  it('ghi đủ khi có lọc', () => {
    expect(applyHistoryQuery('', { type: 'product', user: 'unknown', range: 'all' })).toBe('?type=product&user=unknown&range=all');
  });
});

describe('isCanonicalHistorySearch', () => {
  it('đúng khi chuẩn', () => {
    expect(isCanonicalHistorySearch('?type=page')).toBe(true);
    expect(isCanonicalHistorySearch('')).toBe(true);
  });

  it('sai khi có giá trị sai hoặc range mặc định', () => {
    expect(isCanonicalHistorySearch('?range=7d')).toBe(false);
    expect(isCanonicalHistorySearch('?type=zzz')).toBe(false);
  });
});

describe('hasActiveHistoryFilter', () => {
  it('chỉ true khi khác mặc định', () => {
    expect(hasActiveHistoryFilter(parseHistoryQuery(''))).toBe(false);
    expect(hasActiveHistoryFilter(parseHistoryQuery('?range=30d'))).toBe(true);
    expect(hasActiveHistoryFilter(parseHistoryQuery('?type=page'))).toBe(true);
  });
});
