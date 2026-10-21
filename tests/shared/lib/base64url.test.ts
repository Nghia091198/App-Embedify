import { describe, expect, it } from 'vitest';
import { base64UrlToUtf8, utf8ToBase64Url } from '@/shared/lib/base64url';

function randomString(len: number): string {
  const pools = ['abcXYZ019', ' -_/+=?&"<>', 'Tiếng Việt có dấu ăâđêôơư', '😀🛒✓€', '\u0000\u007f\u0080'];
  let out = '';
  for (let i = 0; i < len; i++) {
    const pool = Array.from(pools[Math.floor(Math.random() * pools.length)]!);
    out += pool[Math.floor(Math.random() * pool.length)];
  }
  return out;
}

describe('base64url', () => {
  it('giống hệt Buffer base64url trên 5000 chuỗi ngẫu nhiên (định dạng embed đang chạy trên shop)', () => {
    for (let i = 0; i < 5000; i++) {
      const s = randomString(Math.floor(Math.random() * 200));
      const expected = Buffer.from(s, 'utf8').toString('base64url');
      expect(utf8ToBase64Url(s)).toBe(expected);
      expect(base64UrlToUtf8(expected)).toBe(s);
    }
  });

  it('đọc được payload thật dạng JSON', () => {
    const payload = JSON.stringify({ v: 1, app: 'https://app.example.com', org: '123', ct: 'article', cid: '9', bi: 0, bid: '7' });
    const b64 = Buffer.from(payload, 'utf8').toString('base64url');
    expect(JSON.parse(base64UrlToUtf8(b64))).toEqual(JSON.parse(payload));
  });

  it('chuỗi lớn (>32KB) không tràn stack', () => {
    const s = 'đ'.repeat(50_000);
    expect(utf8ToBase64Url(s)).toBe(Buffer.from(s, 'utf8').toString('base64url'));
  });

  it('input hỏng → ném lỗi để caller trả null', () => {
    expect(() => base64UrlToUtf8('@@@')).toThrow();
  });
});
