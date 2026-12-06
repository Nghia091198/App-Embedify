import { describe, expect, it } from 'vitest';
import { assistedEventId } from '@/shared/lib/trackingEventIds';
import { clickedAtOf, clickEventIdsOfAssisted } from '@/server/widget/tracking/report/assistedClicks';

const CLICK_A = 'ClickEventIdAAAAAAAAAAAA';
const CLICK_B = 'ClickEventIdBBBBBBBBBBBB';

const click = { event_id: CLICK_A, type: 'product_click' };
const direct = { event_id: 'DirectEventIdCCCCCCCCCCC', type: 'atc_direct' };
const assistedA = { event_id: assistedEventId(CLICK_A), type: 'atc_assisted' };
const assistedB = { event_id: assistedEventId(CLICK_B), type: 'atc_assisted' };

describe('clickEventIdsOfAssisted', () => {
  it('chỉ lấy lượt bấm của sự kiện assisted, mỗi lượt bấm một lần', () => {
    expect(clickEventIdsOfAssisted([click, direct, assistedA, assistedB, assistedA])).toEqual([CLICK_A, CLICK_B]);
  });

  it('không có assisted thì rỗng', () => {
    expect(clickEventIdsOfAssisted([click, direct])).toEqual([]);
  });
});

describe('clickedAtOf', () => {
  const times = new Map([[CLICK_A, '2026-12-05T04:38:20.000Z']]);

  it('ghép assisted với giờ bấm qua click_event_id', () => {
    expect(clickedAtOf(assistedA, times)).toBe('2026-12-05T04:38:20.000Z');
  });

  it('không tìm thấy lượt bấm thì null', () => {
    expect(clickedAtOf(assistedB, times)).toBeNull();
  });

  it('sự kiện không phải assisted luôn null dù id trùng với lượt bấm', () => {
    expect(clickedAtOf(click, times)).toBeNull();
    expect(clickedAtOf(direct, times)).toBeNull();
  });
});
