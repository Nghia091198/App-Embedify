import { describe, expect, it } from 'vitest';
import { TrackingBucket, TrackingRange } from '@/shared/constants/trackingReport';
import { localDateOf, localMidnightUtc, resolveTrackingRange } from '@/server/widget/tracking/report/timeRange';

const VN = 'Asia/Ho_Chi_Minh';
const NOW = new Date('2026-12-05T00:37:00.000Z');

function resolve(range: TrackingRange, now: Date = NOW, timeZone: string = VN) {
  const resolved = resolveTrackingRange({ range, now, timeZone });
  return {
    bucket: resolved.bucket,
    from: resolved.from.toISOString(),
    to: resolved.to.toISOString(),
    previousFrom: resolved.previousFrom.toISOString(),
    previousTo: resolved.previousTo.toISOString(),
  };
}

describe('resolveTrackingRange', () => {
  it('hôm nay: từ 0 giờ theo giờ shop, nhóm theo giờ, kỳ trước là hôm qua cùng giờ', () => {
    expect(resolve(TrackingRange.Today)).toEqual({
      bucket: TrackingBucket.Hour,
      from: '2026-12-04T17:00:00.000Z',
      to: '2026-12-05T00:37:00.000Z',
      previousFrom: '2026-12-03T17:00:00.000Z',
      previousTo: '2026-12-04T00:37:00.000Z',
    });
  });

  it('7 ngày gồm hôm nay, nhóm theo ngày, kỳ trước dài 7 ngày', () => {
    expect(resolve(TrackingRange.Week)).toEqual({
      bucket: TrackingBucket.Day,
      from: '2026-11-28T17:00:00.000Z',
      to: '2026-12-05T00:37:00.000Z',
      previousFrom: '2026-11-21T17:00:00.000Z',
      previousTo: '2026-11-28T00:37:00.000Z',
    });
  });

  it('30 ngày gồm hôm nay', () => {
    const resolved = resolve(TrackingRange.Month);
    expect(resolved.bucket).toBe(TrackingBucket.Day);
    expect(resolved.from).toBe('2026-11-05T17:00:00.000Z');
    expect(resolved.previousFrom).toBe('2026-10-06T17:00:00.000Z');
  });

  it('6 tháng: 26 tuần, bắt đầu từ thứ Hai, nhóm theo tuần', () => {
    const resolved = resolve(TrackingRange.HalfYear);
    expect(resolved.bucket).toBe(TrackingBucket.Week);
    expect(resolved.from).toBe('2026-06-07T17:00:00.000Z');
    const monday = new Date(new Date(resolved.from).getTime() + 7 * 3_600_000);
    expect(monday.getUTCDay()).toBe(1);
  });

  it('hôm nay là thứ Hai thì tuần đầu của 6 tháng lùi đúng 25 tuần', () => {
    const resolved = resolve(TrackingRange.HalfYear, new Date('2026-12-07T05:00:00.000Z'));
    expect(resolved.from).toBe('2026-06-14T17:00:00.000Z');
  });

  it('theo múi giờ shop: 01:00 sáng ngày 5 giờ VN vẫn là ngày 5 dù UTC là ngày 4', () => {
    const now = new Date('2026-12-04T18:00:00.000Z');
    expect(resolve(TrackingRange.Today, now, VN).from).toBe('2026-12-04T17:00:00.000Z');
    expect(resolve(TrackingRange.Today, now, 'UTC').from).toBe('2026-12-04T00:00:00.000Z');
  });

  it('múi giờ có giờ mùa hè: ranh giới ngày dùng đúng chênh lệch của từng ngày', () => {
    const now = new Date('2026-03-09T12:00:00.000Z');
    expect(resolve(TrackingRange.Today, now, 'America/New_York').from).toBe('2026-03-09T04:00:00.000Z');
    expect(resolve(TrackingRange.Week, now, 'America/New_York').from).toBe('2026-03-03T05:00:00.000Z');
  });

  it('kỳ trước luôn kết thúc trước kỳ này và dài bằng kỳ này', () => {
    for (const range of Object.values(TrackingRange)) {
      const resolved = resolveTrackingRange({ range, now: NOW, timeZone: VN });
      expect(resolved.previousTo.getTime()).toBeLessThanOrEqual(resolved.from.getTime());
      expect(resolved.previousTo.getTime() - resolved.previousFrom.getTime()).toBe(
        resolved.to.getTime() - resolved.from.getTime(),
      );
    }
  });
});

describe('localDateOf và localMidnightUtc', () => {
  it('đổi qua lại giữa thời điểm và ngày địa phương', () => {
    const date = localDateOf(new Date('2026-12-04T18:30:00.000Z'), VN);
    expect(date).toEqual({ year: 2026, month: 12, day: 5 });
    expect(localMidnightUtc(date, VN).toISOString()).toBe('2026-12-04T17:00:00.000Z');
  });
});
