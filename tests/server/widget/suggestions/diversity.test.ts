import { describe, expect, it } from 'vitest';
import { MAX_PER_LINE } from '@/server/widget/suggestions/constants';
import { lineKeyOf, spreadLines } from '@/server/widget/suggestions/diversity';
import { COLOR_NAMES, SIZE_CODES } from '@/server/widget/suggestions/variants';
import { makeProduct } from './fixtures';

const entry = (id: string, title: string) => ({ product: makeProduct(id, title) });
const sameLine = (a: string, b: string) => lineKeyOf(makeProduct('1', a)) === lineKeyOf(makeProduct('2', b));

describe('lineKeyOf', () => {
  it('chỉ khác số ở cuối tên thì cùng dòng', () => {
    expect(sameLine('Son lì Velvet 01', 'Son lì Velvet 02')).toBe(true);
    expect(sameLine('Son lì Velvet 01', 'Son lì Velvet 03')).toBe(true);
    expect(sameLine('Legging 01', 'Legging 20')).toBe(true);
  });

  it('chỉ khác mã cỡ ở cuối tên thì cùng dòng', () => {
    expect(sameLine('Áo thun nam cổ tròn S', 'Áo thun nam cổ tròn XL')).toBe(true);
    expect(sameLine('Áo thun nam cổ tròn M', 'Áo thun nam cổ tròn XXL')).toBe(true);
    expect(sameLine('Áo thun nam cổ tròn Free size', 'Áo thun nam cổ tròn L')).toBe(true);
  });

  it('chỉ khác tên màu ở cuối tên thì cùng dòng, không phân biệt dấu và hoa thường', () => {
    expect(sameLine('Áo thun nam cổ tròn Đen', 'Áo thun nam cổ tròn Trắng')).toBe(true);
    expect(sameLine('Áo thun nam cổ tròn ĐEN', 'Áo thun nam cổ tròn den')).toBe(true);
  });

  it('nhiều biến thể nối tiếp ở cuối đều bị bỏ', () => {
    expect(sameLine('Áo thun nam cổ tròn Đen M', 'Áo thun nam cổ tròn Trắng XL')).toBe(true);
    expect(sameLine('Áo thun nam cổ tròn - Đen - Size M', 'Áo thun nam cổ tròn 02 Free size')).toBe(true);
    expect(sameLine('Áo thun nam cổ tròn', 'Áo thun nam cổ tròn Đen')).toBe(true);
  });

  it('"Áo thun nam cổ tròn" và "Áo thun nam cổ tim" khác dòng; "Kem chống nắng" khác nhau theo tên riêng', () => {
    expect(sameLine('Áo thun nam cổ tròn', 'Áo thun nam cổ tim')).toBe(false);
    expect(sameLine('Áo thun nam cổ tròn Đen', 'Áo thun nam cổ tim Đen')).toBe(false);
    expect(sameLine('Kem chống nắng Anessa', 'Kem chống nắng Sunsilk')).toBe(false);
    expect(sameLine('Son lì Velvet 01', 'Son kem Velvet 01')).toBe(false);
  });

  it('biến thể nằm giữa tên không bị bỏ', () => {
    expect(sameLine('Áo Đen thun nam', 'Áo Trắng thun nam')).toBe(false);
  });

  it('tên toàn biến thể vẫn có khoá, không rỗng', () => {
    expect(lineKeyOf(makeProduct('1', '01'))).toBe('01');
    expect(lineKeyOf(makeProduct('1', 'Đen'))).toBe('den');
  });

  it('danh sách biến thể khai báo bằng khoá không dấu', () => {
    for (const code of SIZE_CODES) expect(code).toBe(code.toLowerCase());
    for (const color of COLOR_NAMES) expect(color).toMatch(/^[a-z0-9]+$/);
  });
});

describe('spreadLines', () => {
  const items = [
    entry('1', 'Legging 01'),
    entry('2', 'Legging 02'),
    entry('3', 'Legging 03'),
    entry('4', 'Áo thun nữ'),
    entry('5', 'Mũ lưỡi trai'),
  ];

  it('sản phẩm thứ 3 trở đi của cùng dòng bị đẩy xuống cuối, không bị xoá', () => {
    expect(MAX_PER_LINE).toBe(2);
    expect(spreadLines(items, 12).map((item) => item.product.id)).toEqual(['1', '2', '4', '5', '3']);
  });

  it('giữ nguyên thứ tự trong từng nhóm', () => {
    const many = [...Array.from({ length: 6 }, (_, i) => entry(`l${i}`, `Legging 0${i}`)), entry('a', 'Áo thun'), entry('b', 'Mũ')];
    expect(spreadLines(many, 12).map((item) => item.product.id)).toEqual(['l0', 'l1', 'a', 'b', 'l2', 'l3', 'l4', 'l5']);
  });

  it('số kết quả bằng số mục đầu vào khi chưa chạm giới hạn', () => {
    expect(spreadLines(items, 12)).toHaveLength(items.length);
  });

  it('tôn trọng giới hạn: ưu tiên mục không bị đẩy xuống', () => {
    expect(spreadLines(items, 3).map((item) => item.product.id)).toEqual(['1', '2', '4']);
    expect(spreadLines(items, 4).map((item) => item.product.id)).toEqual(['1', '2', '4', '5']);
    expect(spreadLines(items, 0)).toEqual([]);
  });

  it('toàn bộ cùng một dòng thì vẫn trả đủ, không ít hơn đầu vào', () => {
    const line = Array.from({ length: 5 }, (_, i) => entry(String(i), `Legging 0${i}`));
    expect(spreadLines(line, 12)).toHaveLength(5);
    expect(spreadLines(line, 3)).toHaveLength(3);
  });
});
