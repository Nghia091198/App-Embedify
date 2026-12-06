import { describe, expect, it } from 'vitest';
import {
  bucketAxisLabel,
  cartRatePercent,
  cartTotal,
  contentDisplayName,
  deltaPercent,
  eventContentSub,
  eventDetailText,
  eventKindLabel,
  eventProductSub,
  formatClock,
  formatDelta,
  formatEventDay,
  formatRate,
  localTodayKey,
  parseTrackingEventFilter,
  parseTrackingRange,
  productDisplayName,
  shouldShowAxisLabel,
  totalsHaveData,
  trackingRangeLabel,
} from '@/client/lib/trackingFormat';
import { TrackEventType, TrackMethod, TrackSource } from '@/shared/constants/tracking';
import { TrackingBucket, TrackingEventFilter, TrackingRange } from '@/shared/constants/trackingReport';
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

describe('parse khoảng thời gian và bộ lọc từ URL', () => {
  it('mặc định 7 ngày và Tất cả khi thiếu hoặc sai', () => {
    expect(parseTrackingRange(null)).toBe(TrackingRange.Week);
    expect(parseTrackingRange('1y')).toBe(TrackingRange.Week);
    expect(parseTrackingEventFilter(null)).toBe(TrackingEventFilter.All);
    expect(parseTrackingEventFilter('other')).toBe(TrackingEventFilter.All);
  });

  it('nhận giá trị hợp lệ', () => {
    expect(parseTrackingRange('today')).toBe(TrackingRange.Today);
    expect(parseTrackingRange('30d')).toBe(TrackingRange.Month);
    expect(parseTrackingRange('6m')).toBe(TrackingRange.HalfYear);
    expect(parseTrackingEventFilter('cart')).toBe(TrackingEventFilter.Cart);
    expect(parseTrackingEventFilter('click')).toBe(TrackingEventFilter.Click);
  });

  it('nhãn tiếng Việt', () => {
    expect(Object.values(TrackingRange).map(trackingRangeLabel)).toEqual(['Hôm nay', '7 ngày', '30 ngày', '6 tháng']);
  });
});

describe('số liệu', () => {
  const totals = { clicks: 86, atc_direct: 15, atc_assisted: 8 };

  it('thêm giỏ = trực tiếp + sau khi bấm', () => {
    expect(cartTotal(totals)).toBe(23);
  });

  it('tỷ lệ thêm giỏ / bấm làm tròn một số lẻ; không có lượt bấm thì null', () => {
    expect(cartRatePercent(totals)).toBe(26.7);
    expect(cartRatePercent({ clicks: 0, atc_direct: 3, atc_assisted: 0 })).toBeNull();
    expect(formatRate(26.7)).toBe('26,7%');
    expect(formatRate(null)).toBe('0%');
  });

  it('chênh lệch chỉ có khi kỳ trước có dữ liệu', () => {
    expect(deltaPercent(15, 10)).toBe(50);
    expect(deltaPercent(0, 10)).toBe(-100);
    expect(deltaPercent(5, 0)).toBeNull();
    expect(formatDelta(12)).toBe('+12%');
    expect(formatDelta(-5)).toBe('-5%');
    expect(formatDelta(0)).toBe('0%');
    expect(formatDelta(null)).toBeNull();
  });

  it('có dữ liệu khi bất kỳ số nào lớn hơn 0', () => {
    expect(totalsHaveData({ clicks: 0, atc_direct: 0, atc_assisted: 0 })).toBe(false);
    expect(totalsHaveData({ clicks: 0, atc_direct: 0, atc_assisted: 1 })).toBe(true);
  });
});

describe('nhãn sự kiện', () => {
  it('ba loại sự kiện', () => {
    expect(eventKindLabel(TrackEventType.AtcDirect)).toBe('Thêm giỏ · trực tiếp');
    expect(eventKindLabel(TrackEventType.AtcAssisted)).toBe('Thêm giỏ · sau khi bấm');
    expect(eventKindLabel(TrackEventType.ProductClick)).toBe('Bấm xem');
  });

  it('tên thay thế khi chưa biết tên', () => {
    expect(productDisplayName(null, '11')).toBe('Sản phẩm #11');
    expect(productDisplayName('Áo', '11')).toBe('Áo');
    expect(contentDisplayName(null, '5')).toBe('Nội dung #5');
  });

  it('dòng phụ sản phẩm: phân loại · số lượng; lượt bấm không có số lượng', () => {
    expect(eventProductSub(item({ variant_title: 'Size M' }))).toBe('Size M · x1');
    expect(eventProductSub(item({ quantity: 2 }))).toBe('x2');
    expect(eventProductSub(item({ quantity: null }))).toBe('');
    expect(eventProductSub(item({ type: TrackEventType.ProductClick, quantity: 1, variant_title: 'Size M' }))).toBe('Size M');
    expect(eventProductSub(item({ type: TrackEventType.ProductClick, quantity: 1 }))).toBe('');
  });

  it('dòng phụ nội dung: Block N · loại nội dung', () => {
    expect(eventContentSub(item({ block_index: 1 }))).toBe('Block 2 · Bài viết');
    expect(eventContentSub(item({ content_type: 'page' }))).toBe('Block 1 · Trang');
  });
});

describe('cột Chi tiết chỉ dùng dữ liệu đang lưu', () => {
  it('Trên thẻ / Trong xem nhanh theo source', () => {
    expect(eventDetailText(item({ source: TrackSource.Block }), VN)).toBe('Trên thẻ');
    expect(eventDetailText(item({ source: TrackSource.Quickview }), VN)).toBe('Trong xem nhanh');
    expect(eventDetailText(item({ type: TrackEventType.ProductClick, source: TrackSource.Quickview }), VN)).toBe('Trong xem nhanh');
  });

  it('assisted: Bấm lúc HH:mm:ss theo múi giờ shop', () => {
    const assisted = item({ type: TrackEventType.AtcAssisted, clicked_at: '2026-12-05T04:38:20.000Z' });
    expect(eventDetailText(assisted, VN)).toBe('Bấm lúc 11:38:20');
    expect(eventDetailText(assisted, 'UTC')).toBe('Bấm lúc 04:38:20');
  });

  it('assisted không còn lượt bấm thì rơi về source', () => {
    expect(eventDetailText(item({ type: TrackEventType.AtcAssisted, clicked_at: null }), VN)).toBe('Trên thẻ');
  });

  it('không bao giờ ra "Mua ngay" hay "Mở tab mới"', () => {
    for (const source of [TrackSource.Block, TrackSource.Quickview]) {
      for (const type of Object.values(TrackEventType)) {
        for (const method of Object.values(TrackMethod)) {
          const text = eventDetailText(item({ source, type, method, clicked_at: null }), VN);
          expect(text).not.toMatch(/Mua ngay|Mở tab mới/);
        }
      }
    }
  });
});

describe('thời gian theo múi giờ shop', () => {
  const now = new Date('2026-12-05T05:00:00.000Z');

  it('giờ:phút:giây', () => {
    expect(formatClock('2026-12-05T04:48:12.000Z', VN)).toBe('11:48:12');
    expect(formatClock('2026-12-05T04:48:12.000Z', 'UTC')).toBe('04:48:12');
    expect(formatClock('2026-12-04T17:00:00.000Z', VN)).toBe('00:00:00');
    expect(formatClock('không phải ngày', VN)).toBe('');
  });

  it('Hôm nay / Hôm qua / dd/mm', () => {
    expect(formatEventDay('2026-12-05T04:48:12.000Z', VN, now)).toBe('Hôm nay');
    expect(formatEventDay('2026-12-04T13:07:09.000Z', VN, now)).toBe('Hôm qua');
    expect(formatEventDay('2026-12-01T03:00:00.000Z', VN, now)).toBe('01/12');
    expect(formatEventDay('không phải ngày', VN, now)).toBe('');
  });

  it('00:30 sáng giờ VN là hôm nay dù UTC còn là ngày hôm trước', () => {
    expect(formatEventDay('2026-12-04T17:30:00.000Z', VN, now)).toBe('Hôm nay');
    expect(formatEventDay('2026-12-04T17:30:00.000Z', 'UTC', now)).toBe('Hôm qua');
  });

  it('hôm qua đúng cả khi qua đầu tháng', () => {
    const firstOfMonth = new Date('2026-12-01T05:00:00.000Z');
    expect(formatEventDay('2026-11-30T05:00:00.000Z', VN, firstOfMonth)).toBe('Hôm qua');
  });

  it('khoá ngày hôm nay', () => {
    expect(localTodayKey(new Date('2026-12-04T18:00:00.000Z'), VN)).toBe('2026-12-05');
  });
});

describe('trục biểu đồ', () => {
  it('nhãn theo loại nhóm', () => {
    const today = '2026-12-05';
    expect(bucketAxisLabel('2026-12-05T00:00:00', TrackingBucket.Day, today)).toBe('Hôm nay');
    expect(bucketAxisLabel('2026-12-04T00:00:00', TrackingBucket.Day, today)).toBe('04/12');
    expect(bucketAxisLabel('2026-12-05T13:00:00', TrackingBucket.Hour, today)).toBe('13h');
    expect(bucketAxisLabel('2026-06-08T00:00:00', TrackingBucket.Week, today)).toBe('08/06');
  });

  it('ít cột thì hiện hết nhãn; nhiều cột thì thưa ra và luôn hiện cột cuối', () => {
    expect([0, 1, 2, 3, 4, 5, 6].every((index) => shouldShowAxisLabel(index, 7))).toBe(true);
    expect(shouldShowAxisLabel(29, 30)).toBe(true);
    expect(shouldShowAxisLabel(28, 30)).toBe(false);
    expect(shouldShowAxisLabel(25, 30)).toBe(true);
    const shown = Array.from({ length: 30 }, (_, index) => shouldShowAxisLabel(index, 30)).filter(Boolean).length;
    expect(shown).toBeLessThanOrEqual(9);
  });
});
