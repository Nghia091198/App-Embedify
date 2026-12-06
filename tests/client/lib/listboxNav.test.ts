import { describe, expect, it } from 'vitest';
import { listboxKeyOf, ListboxKey, moveListboxIndex, placePopup } from '@/client/lib/listboxNav';

describe('moveListboxIndex', () => {
  it('danh sách rỗng trả -1', () => {
    expect(moveListboxIndex({ count: 0, current: 0, key: ListboxKey.Next })).toBe(-1);
  });

  it('xuống, lên và dừng ở hai đầu', () => {
    expect(moveListboxIndex({ count: 3, current: 0, key: ListboxKey.Next })).toBe(1);
    expect(moveListboxIndex({ count: 3, current: 2, key: ListboxKey.Next })).toBe(2);
    expect(moveListboxIndex({ count: 3, current: 1, key: ListboxKey.Previous })).toBe(0);
    expect(moveListboxIndex({ count: 3, current: 0, key: ListboxKey.Previous })).toBe(0);
  });

  it('chưa chọn thì xuống ra đầu, lên ra cuối', () => {
    expect(moveListboxIndex({ count: 3, current: -1, key: ListboxKey.Next })).toBe(0);
    expect(moveListboxIndex({ count: 3, current: -1, key: ListboxKey.Previous })).toBe(2);
  });

  it('Home và End', () => {
    expect(moveListboxIndex({ count: 5, current: 2, key: ListboxKey.First })).toBe(0);
    expect(moveListboxIndex({ count: 5, current: 2, key: ListboxKey.Last })).toBe(4);
  });
});

describe('listboxKeyOf', () => {
  it('đổi phím thành hướng, phím khác là null', () => {
    expect(listboxKeyOf('ArrowDown')).toBe(ListboxKey.Next);
    expect(listboxKeyOf('ArrowUp')).toBe(ListboxKey.Previous);
    expect(listboxKeyOf('Home')).toBe(ListboxKey.First);
    expect(listboxKeyOf('End')).toBe(ListboxKey.Last);
    expect(listboxKeyOf('a')).toBeNull();
  });
});

describe('placePopup', () => {
  const rect = { top: 100, bottom: 140, left: 20, width: 200 };

  it('đủ chỗ phía dưới thì mở xuống', () => {
    const placement = placePopup({ rect, viewportHeight: 800 });
    expect(placement).toMatchObject({ openUp: false, top: 144, left: 20, width: 200, maxHeight: 288 });
  });

  it('sát đáy màn hình thì mở lên', () => {
    const placement = placePopup({ rect: { ...rect, top: 700, bottom: 740 }, viewportHeight: 760 });
    expect(placement.openUp).toBe(true);
    expect(placement.top).toBe(696);
  });

  it('chiều cao tối thiểu khi quá chật', () => {
    const placement = placePopup({ rect: { ...rect, top: 20, bottom: 60 }, viewportHeight: 100 });
    expect(placement.maxHeight).toBe(120);
  });
});
