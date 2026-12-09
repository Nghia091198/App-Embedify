import { describe, expect, it } from 'vitest';
import { isOrgContextMismatch } from '@/server/haravan/auth/orgContext';

describe('isOrgContextMismatch', () => {
  it('khác shop thì là lệch', () => {
    expect(isOrgContextMismatch('1000409857', '200000883969')).toBe(true);
    expect(isOrgContextMismatch('200000883969', 200000883969)).toBe(false);
  });

  it('không có header, header rỗng hoặc session chưa có org thì không chặn', () => {
    expect(isOrgContextMismatch(undefined, '1')).toBe(false);
    expect(isOrgContextMismatch('  ', '1')).toBe(false);
    expect(isOrgContextMismatch('1', null)).toBe(false);
  });
});
