import { describe, expect, it } from 'vitest';
import { decodeEventCursor, encodeEventCursor } from '@/server/widget/tracking/report/eventCursor';

const CURSOR = { occurredAt: '2026-12-05T04:48:12.345Z', eventId: 'AbCdEfGhIjKlMnOpQrStUvWx:a' };

describe('eventCursor', () => {
  it('mã hoá rồi giải mã ra đúng giá trị', () => {
    expect(decodeEventCursor(encodeEventCursor(CURSOR))).toEqual(CURSOR);
  });

  it('chuẩn hoá thời gian về ISO UTC', () => {
    const encoded = encodeEventCursor({ occurredAt: '2026-12-05T11:48:12.345+07:00', eventId: CURSOR.eventId });
    expect(decodeEventCursor(encoded)?.occurredAt).toBe('2026-12-05T04:48:12.345Z');
  });

  it.each([
    ['rỗng', ''],
    ['không phải base64 có dấu |', Buffer.from('abc').toString('base64url')],
    ['thời gian sai', Buffer.from('khong-phai-ngay|AbCdEfGh12').toString('base64url')],
    ['event_id quá ngắn', Buffer.from('2026-12-05T04:48:12.345Z|abc').toString('base64url')],
    ['event_id có ký tự lạ', Buffer.from('2026-12-05T04:48:12.345Z|AbCdEfGh"12').toString('base64url')],
    ['thiếu thời gian', Buffer.from('|AbCdEfGh12').toString('base64url')],
  ])('từ chối cursor hỏng: %s', (_name, raw) => {
    expect(decodeEventCursor(raw)).toBeNull();
  });
});
