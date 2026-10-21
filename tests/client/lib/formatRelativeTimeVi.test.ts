import { describe, expect, it } from 'vitest';
import { formatRelativeTimeVi } from '@/client/lib/formatRelativeTimeVi.js';

describe('formatRelativeTimeVi', () => {
  const now = new Date('2026-05-19T12:00:00.000Z').getTime();

  it('phút trước', () => {
    const iso = new Date(now - 15 * 60 * 1000).toISOString();
    expect(formatRelativeTimeVi(iso, now)).toBe('15 phút trước');
  });

  it('vừa xong', () => {
    const iso = new Date(now - 20 * 1000).toISOString();
    expect(formatRelativeTimeVi(iso, now)).toBe('Vừa xong');
  });
});
