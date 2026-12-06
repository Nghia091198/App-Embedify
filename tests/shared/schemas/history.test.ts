import { describe, expect, it } from 'vitest';
import { encodeHistoryCursor } from '@/shared/lib/historyCursor.js';
import { adminHistoryQuerySchema } from '@/shared/schemas/history.js';

describe('adminHistoryQuerySchema', () => {
  it('mặc định range 7d, limit 30, không bộ lọc', () => {
    expect(adminHistoryQuerySchema.parse({})).toEqual({ type: undefined, user: undefined, range: '7d', limit: 30, cursor: undefined });
  });

  it('nhận giá trị hợp lệ', () => {
    const cursor = encodeHistoryCursor({ createdAt: '2026-01-01T00:00:00.000Z', id: '7' });
    const parsed = adminHistoryQuerySchema.parse({ type: 'article', user: 'sub:abc', range: '30d', limit: '50', cursor });
    expect(parsed).toMatchObject({ type: 'article', user: 'sub:abc', range: '30d', limit: 50 });
    expect(parsed.cursor).toEqual({ createdAt: '2026-01-01T00:00:00.000Z', id: '7' });
  });

  it.each(['unknown', 'sub:1', 'email:a@b.co'])('nhận user %s', (user) => {
    expect(adminHistoryQuerySchema.parse({ user }).user).toBe(user);
  });

  it('bỏ qua type, user, range, limit sai', () => {
    const parsed = adminHistoryQuerySchema.parse({ type: 'blog', user: 'abc', range: '1y', limit: '9999' });
    expect(parsed).toMatchObject({ type: undefined, user: undefined, range: '7d', limit: 30 });
    expect(adminHistoryQuerySchema.parse({ limit: '0' }).limit).toBe(30);
    expect(adminHistoryQuerySchema.parse({ user: `sub:${'x'.repeat(200)}` }).user).toBeUndefined();
  });

  it('cursor sai thì lỗi', () => {
    expect(adminHistoryQuerySchema.safeParse({ cursor: 'rác' }).success).toBe(false);
    expect(adminHistoryQuerySchema.safeParse({ cursor: 'x'.repeat(500) }).success).toBe(false);
  });

  it('cursor rỗng coi như không có', () => {
    expect(adminHistoryQuerySchema.parse({ cursor: '' }).cursor).toBeUndefined();
  });
});
