import { describe, expect, it } from 'vitest';
import { eventDetailText, eventKindLabel, formatClock, formatLocalDateTime, zonedParts } from '@/shared/lib/trackingLabels';
import { TrackEventType, TrackMethod, TrackSource } from '@/shared/constants/tracking';
import type { TrackingEventItem } from '@/shared/types/trackingReport';

const VN = 'Asia/Ho_Chi_Minh';

function item(overrides: Partial<TrackingEventItem> = {}): TrackingEventItem {
  return {
    event_id: 'EventIdAAAAAAAAAAAAAAAA',
    type: TrackEventType.AtcDirect,
    occurred_at: '2026-12-05T04:48:12.000Z',
    clicked_at: null,
    source: TrackSource.Block,
    method: TrackMethod.Direct,
    quantity: 1,
    block_index: 0,
    content_type: 'article',
    content_id: '5',
    content_title: null,
    content_blog_id: null,
    product_id: '11',
    product_title: null,
    variant_title: null,
    ...overrides,
  };
}

describe('trackingLabels (dùng chung client và server)', () => {
  it('nhãn ba loại sự kiện', () => {
    expect(eventKindLabel(TrackEventType.AtcDirect)).toBe('Thêm giỏ · trực tiếp');
    expect(eventKindLabel(TrackEventType.AtcAssisted)).toBe('Thêm giỏ · sau khi bấm');
    expect(eventKindLabel(TrackEventType.ProductClick)).toBe('Bấm xem');
  });

  it('giờ và ngày giờ theo múi giờ', () => {
    expect(formatClock('2026-12-05T04:48:12.000Z', VN)).toBe('11:48:12');
    expect(formatClock('2026-12-05T04:48:12.000Z', 'UTC')).toBe('04:48:12');
    expect(formatLocalDateTime('2026-12-05T04:48:12.000Z', VN)).toBe('2026-12-05 11:48:12');
    expect(formatLocalDateTime('2026-12-04T17:30:00.000Z', VN)).toBe('2026-12-05 00:30:00');
    expect(formatLocalDateTime('2026-12-04T17:30:00.000Z', 'UTC')).toBe('2026-12-04 17:30:00');
  });

  it('giá trị sai thì trả rỗng', () => {
    expect(formatClock('không phải ngày', VN)).toBe('');
    expect(formatLocalDateTime('', VN)).toBe('');
    expect(zonedParts('x', VN, { year: 'numeric' })).toEqual({});
  });

  it('chi tiết: Trên thẻ, Trong xem nhanh, Bấm lúc cho assisted', () => {
    expect(eventDetailText(item(), VN)).toBe('Trên thẻ');
    expect(eventDetailText(item({ source: TrackSource.Quickview }), VN)).toBe('Trong xem nhanh');
    expect(eventDetailText(item({ type: TrackEventType.AtcAssisted, clicked_at: '2026-12-05T04:38:20.000Z' }), VN)).toBe('Bấm lúc 11:38:20');
    expect(eventDetailText(item({ type: TrackEventType.AtcAssisted, clicked_at: null }), VN)).toBe('Trên thẻ');
  });
});
