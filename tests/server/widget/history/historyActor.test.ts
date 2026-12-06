import { describe, expect, it } from 'vitest';
import { actorKeyOf, collectActors, parseUserFilter, toHistoryActor } from '@/server/widget/history/historyActor.js';

const rec = (sub: string | null, name: string | null, email: string | null) => ({ actor_sub: sub, actor_name: name, actor_email: email });

describe('actorKeyOf', () => {
  it('ưu tiên sub, rồi email, rồi unknown', () => {
    expect(actorKeyOf(rec('s1', 'An', 'a@x.co'))).toBe('sub:s1');
    expect(actorKeyOf(rec(null, 'An', 'a@x.co'))).toBe('email:a@x.co');
    expect(actorKeyOf(rec(null, 'An', null))).toBe('unknown');
  });
});

describe('toHistoryActor', () => {
  it('dòng mới giữ nguyên tên và email', () => {
    expect(toHistoryActor(rec('s1', 'An', 'a@x.co'), 'Shop')).toEqual({ key: 'sub:s1', name: 'An', email: 'a@x.co' });
  });

  it('dòng cũ có tên trùng tên shop thì bỏ tên, giữ email', () => {
    expect(toHistoryActor(rec(null, 'shop xinh', 'a@x.co'), 'Shop Xinh')).toEqual({ key: 'email:a@x.co', name: null, email: 'a@x.co' });
  });

  it('dòng cũ chỉ có tên shop thì không có người sửa', () => {
    expect(toHistoryActor(rec(null, 'Shop', null), 'Shop')).toBeNull();
  });

  it('có sub thì tên trùng tên shop vẫn giữ (tên tài khoản)', () => {
    expect(toHistoryActor(rec('s1', 'Shop', null), 'Shop')?.name).toBe('Shop');
  });

  it('không có gì thì null', () => {
    expect(toHistoryActor(rec(null, null, null), 'Shop')).toBeNull();
  });

  it('không có orgname thì giữ tên', () => {
    expect(toHistoryActor(rec(null, 'An', null), null)).toEqual({ key: 'unknown', name: 'An', email: null });
  });
});

describe('collectActors', () => {
  it('loại trùng theo khoá và gộp tên / email còn thiếu', () => {
    const actors = collectActors(
      [rec('s1', null, null), rec('s1', 'An', 'a@x.co'), rec(null, 'Shop', null), rec(null, null, null), rec(null, null, 'b@x.co')],
      'Shop',
    );
    expect(actors).toEqual([
      { key: 'sub:s1', name: 'An', email: 'a@x.co' },
      { key: 'unknown', name: null, email: null },
      { key: 'email:b@x.co', name: null, email: 'b@x.co' },
    ]);
  });

  it('rỗng thì rỗng', () => {
    expect(collectActors([], 'Shop')).toEqual([]);
  });
});

describe('parseUserFilter', () => {
  it('đọc từng loại khoá', () => {
    expect(parseUserFilter('sub:s1')).toEqual({ kind: 'sub', sub: 's1' });
    expect(parseUserFilter('email:a@x.co')).toEqual({ kind: 'email', email: 'a@x.co' });
    expect(parseUserFilter('unknown')).toEqual({ kind: 'unknown' });
  });

  it('không có hoặc lạ thì undefined', () => {
    expect(parseUserFilter(undefined)).toBeUndefined();
    expect(parseUserFilter('abc')).toBeUndefined();
  });
});
