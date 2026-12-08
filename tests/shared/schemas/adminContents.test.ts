import { describe, expect, it } from 'vitest';
import { adminContentsParamSchema, adminContentsQuerySchema } from '@/shared/schemas/adminContents';

describe('adminContentsParamSchema', () => {
  it('nhận 3 loại nội dung', () => {
    for (const type of ['article', 'page', 'product']) {
      expect(adminContentsParamSchema.safeParse({ type }).success).toBe(true);
    }
  });

  it('từ chối slug số nhiều, rỗng, thiếu, sai kiểu', () => {
    expect(adminContentsParamSchema.safeParse({ type: 'articles' }).success).toBe(false);
    expect(adminContentsParamSchema.safeParse({ type: '' }).success).toBe(false);
    expect(adminContentsParamSchema.safeParse({}).success).toBe(false);
    expect(adminContentsParamSchema.safeParse({ type: 5 }).success).toBe(false);
  });
});

describe('adminContentsQuerySchema', () => {
  it('mặc định: q rỗng, không status, page 1', () => {
    expect(adminContentsQuerySchema.parse({})).toEqual({ q: '', status: undefined, page: 1, page_size: 20 });
  });

  it('cắt khoảng trắng q và giới hạn 200 ký tự', () => {
    expect(adminContentsQuerySchema.parse({ q: '  áo thun  ' }).q).toBe('áo thun');
    expect(adminContentsQuerySchema.parse({ q: 'a'.repeat(500) }).q).toHaveLength(200);
  });

  it('q sai kiểu thì bỏ qua', () => {
    expect(adminContentsQuerySchema.parse({ q: ['a', 'b'] }).q).toBe('');
    expect(adminContentsQuerySchema.parse({ q: 5 }).q).toBe('');
  });

  it('nhận status configured và empty', () => {
    expect(adminContentsQuerySchema.parse({ status: 'configured' }).status).toBe('configured');
    expect(adminContentsQuerySchema.parse({ status: 'empty' }).status).toBe('empty');
  });

  it('status sai thì không hợp lệ', () => {
    expect(adminContentsQuerySchema.safeParse({ status: 'all' }).success).toBe(false);
    expect(adminContentsQuerySchema.safeParse({ status: '' }).success).toBe(false);
    expect(adminContentsQuerySchema.safeParse({ status: 'CONFIGURED' }).success).toBe(false);
  });

  it('page hợp lệ giữ nguyên, dạng chuỗi được đổi sang số', () => {
    expect(adminContentsQuerySchema.parse({ page: '3' }).page).toBe(3);
    expect(adminContentsQuerySchema.parse({ page: '1000' }).page).toBe(1000);
    expect(adminContentsQuerySchema.parse({ page: '1070' }).page).toBe(1070);
    expect(adminContentsQuerySchema.parse({ page: '9999' }).page).toBe(9999);
  });

  it('page sai thì về 1', () => {
    for (const page of ['0', '-2', '10000', 'abc', '2.5', '', ['1', '2']]) {
      expect(adminContentsQuerySchema.parse({ page }).page).toBe(1);
    }
  });

  it('page_size chỉ nhận 20, 50, 100; giá trị khác về 20', () => {
    expect(adminContentsQuerySchema.parse({ page_size: '50' }).page_size).toBe(50);
    expect(adminContentsQuerySchema.parse({ page_size: 100 }).page_size).toBe(100);
    for (const value of ['30', '0', '-20', '1000', 'abc', '', ['50', '100'], null]) {
      expect(adminContentsQuerySchema.parse({ page_size: value }).page_size).toBe(20);
    }
  });
});