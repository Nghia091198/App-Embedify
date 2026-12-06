import { describe, expect, it } from 'vitest';
import { decodeHistoryCursor, encodeHistoryCursor } from '@/shared/lib/historyCursor.js';
import { utf8ToBase64Url } from '@/shared/lib/base64url.js';

describe('historyCursor', () => {
  it('mã hoá rồi giải mã ra đúng giá trị', () => {
    const cursor = { createdAt: '2026-11-17T03:04:05.678Z', id: 'abc-123' };
    expect(decodeHistoryCursor(encodeHistoryCursor(cursor))).toEqual(cursor);
  });

  it('chuẩn hoá thời gian về ISO', () => {
    const raw = utf8ToBase64Url(JSON.stringify({ t: '2026-11-17T10:04:05+07:00', id: '5' }));
    expect(decodeHistoryCursor(raw)).toEqual({ createdAt: '2026-11-17T03:04:05.000Z', id: '5' });
  });

  it.each([
    ['không phải base64', '***'],
    ['không phải JSON', utf8ToBase64Url('abc')],
    ['JSON không phải object', utf8ToBase64Url('5')],
    ['thiếu id', utf8ToBase64Url(JSON.stringify({ t: '2026-01-01T00:00:00Z' }))],
    ['thời gian sai', utf8ToBase64Url(JSON.stringify({ t: 'hôm qua', id: '1' }))],
    ['id có ký tự lạ', utf8ToBase64Url(JSON.stringify({ t: '2026-01-01T00:00:00Z', id: '1),or(id.gt.0' }))],
    ['id rỗng', utf8ToBase64Url(JSON.stringify({ t: '2026-01-01T00:00:00Z', id: '' }))],
  ])('từ chối cursor %s', (_name, raw) => {
    expect(decodeHistoryCursor(raw)).toBeNull();
  });
});
