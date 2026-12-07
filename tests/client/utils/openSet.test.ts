import { describe, expect, it } from 'vitest';
import { ensureOpen, initialOpen, toggleOpen } from '@/client/utils/openSet';

describe('mở nhiều mục cùng lúc', () => {
  it('bấm mở mục khác thì mục đang mở vẫn giữ nguyên', () => {
    const afterColor = toggleOpen(initialOpen<string>(null), 'color');
    const afterDisplay = toggleOpen(afterColor, 'display');
    expect([...afterDisplay]).toEqual(['color', 'display']);
  });

  it('bấm lại mục đang mở thì chỉ đóng mục đó', () => {
    const open = toggleOpen(new Set(['color', 'display']), 'color');
    expect([...open]).toEqual(['display']);
  });

  it('không sửa trực tiếp tập cũ', () => {
    const before = new Set(['color']);
    toggleOpen(before, 'display');
    expect([...before]).toEqual(['color']);
  });

  it('chuyển sang mục cài đặt khác thì mở thêm mục đó, giữ các mục đang mở', () => {
    expect([...ensureOpen(new Set(['color']), 'commerce')]).toEqual(['color', 'commerce']);
    const open = new Set(['color']);
    expect(ensureOpen(open, 'color')).toBe(open);
    expect(ensureOpen(open, null)).toBe(open);
  });

  it('khởi tạo theo mục của đường dẫn', () => {
    expect([...initialOpen('color')]).toEqual(['color']);
    expect(initialOpen(null).size).toBe(0);
  });
});
