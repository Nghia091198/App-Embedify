import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { clientIpOf } from '@/server/lib/clientIp';

async function ipFor(headers: Record<string, string>): Promise<string> {
  const app = new Hono();
  app.get('/ip', (c) => c.text(clientIpOf(c)));
  const res = await app.request('/ip', { headers });
  return res.text();
}

describe('clientIpOf', () => {
  it('ưu tiên X-Real-IP (Nginx đặt từ $remote_addr)', async () => {
    expect(await ipFor({ 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '10.0.0.1, 198.51.100.2' })).toBe('203.0.113.7');
  });

  it('không có X-Real-IP → lấy giá trị CUỐI của X-Forwarded-For (do proxy thêm, không phải khách)', async () => {
    expect(await ipFor({ 'x-forwarded-for': '6.6.6.6, 203.0.113.9' })).toBe('203.0.113.9');
    expect(await ipFor({ 'x-forwarded-for': '203.0.113.9' })).toBe('203.0.113.9');
  });

  it('chấp nhận IPv6', async () => {
    expect(await ipFor({ 'x-real-ip': '2001:db8::1' })).toBe('2001:db8::1');
  });

  it('giá trị rác bị bỏ qua, rơi về giá trị kế tiếp rồi về "unknown"', async () => {
    expect(await ipFor({ 'x-real-ip': 'not an ip!', 'x-forwarded-for': '203.0.113.9' })).toBe('203.0.113.9');
    expect(await ipFor({ 'x-real-ip': '<script>', 'x-forwarded-for': 'abc def' })).toBe('unknown');
    expect(await ipFor({ 'x-real-ip': 'a'.repeat(100) })).toBe('unknown');
    expect(await ipFor({})).toBe('unknown');
  });
});
