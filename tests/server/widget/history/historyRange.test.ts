import { describe, expect, it } from 'vitest';
import { historyRangeStart, historyVisibleSince } from '@/server/widget/history/loadHistory';
import { HistoryRange } from '@/shared/constants/history';
import { MS_PER_DAY } from '@/shared/constants/plans';

const NOW = new Date('2026-12-06T01:00:00.000Z');
const daysBefore = (iso: string) => (NOW.getTime() - new Date(iso).getTime()) / MS_PER_DAY;

describe('lịch sử chỉ xem được 6 tháng', () => {
  it('mốc xem được là 180 ngày trước', () => {
    expect(daysBefore(historyVisibleSince(NOW))).toBe(180);
  });

  it('"Tất cả" bị chặn ở 180 ngày, không còn là không giới hạn', () => {
    expect(historyRangeStart(HistoryRange.All, NOW)).toBe(historyVisibleSince(NOW));
  });

  it('các khoảng ngắn giữ nguyên (7, 30, 90 ngày)', () => {
    expect(daysBefore(historyRangeStart(HistoryRange.Days7, NOW))).toBe(7);
    expect(daysBefore(historyRangeStart(HistoryRange.Days30, NOW))).toBe(30);
    expect(daysBefore(historyRangeStart(HistoryRange.Days90, NOW))).toBe(90);
  });

  it('mọi khoảng đều không vượt 180 ngày', () => {
    for (const range of Object.values(HistoryRange)) expect(daysBefore(historyRangeStart(range, NOW))).toBeLessThanOrEqual(180);
  });
});
