import { describe, expect, it } from 'vitest';
import { popoverPosition, sameBox, spotlightBox } from '@/client/utils/tourPlacement';

const VIEWPORT = { width: 1200, height: 800 };
const CARD = { width: 340, height: 200 };

describe('vị trí thẻ hướng dẫn', () => {
  it('đủ chỗ thì nằm dưới phần tử, canh giữa theo phần tử', () => {
    const target = { top: 100, left: 500, width: 100, height: 40 };
    const position = popoverPosition(target, VIEWPORT, CARD);
    expect(position.top).toBeGreaterThan(target.top + target.height);
    expect(position.left).toBe(500 + 50 - 170);
  });

  it('phần tử sát đáy thì thẻ lên trên', () => {
    const target = { top: 700, left: 500, width: 100, height: 40 };
    const position = popoverPosition(target, VIEWPORT, CARD);
    expect(position.top + CARD.height).toBeLessThan(target.top);
  });

  it('không lọt ra ngoài mép trái / phải màn hình', () => {
    expect(popoverPosition({ top: 100, left: 0, width: 20, height: 20 }, VIEWPORT, CARD).left).toBe(16);
    expect(popoverPosition({ top: 100, left: 1190, width: 10, height: 20 }, VIEWPORT, CARD).left).toBe(1200 - 340 - 16);
  });

  it('chưa thấy phần tử thì thẻ ở giữa, sát đáy màn hình', () => {
    expect(popoverPosition(null, VIEWPORT, CARD)).toEqual({ top: 800 - 200 - 16, left: (1200 - 340) / 2 });
  });

  it('vùng làm nổi rộng hơn phần tử một chút', () => {
    expect(spotlightBox({ top: 100, left: 100, width: 50, height: 20 })).toEqual({ top: 94, left: 94, width: 62, height: 32 });
  });

  it('so sánh vị trí bỏ qua lệch dưới 1px', () => {
    expect(sameBox({ top: 1, left: 1, width: 1, height: 1 }, { top: 1.4, left: 1, width: 1, height: 1 })).toBe(true);
    expect(sameBox({ top: 1, left: 1, width: 1, height: 1 }, { top: 3, left: 1, width: 1, height: 1 })).toBe(false);
    expect(sameBox(null, null)).toBe(true);
  });
});
