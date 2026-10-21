import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiMonitor, normalizeEndpoint } from '@/server/lib/http/apiMonitor.js';
import { httpRequest } from '@/server/lib/http/httpClient.js';

vi.mock('@/server/lib/logger.js', () => {
  const l = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  return { logger: l };
});

function res(status: number, body = '{}', headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

describe('normalizeEndpoint', () => {
  it('thay id số và bỏ query', () => {
    expect(normalizeEndpoint('https://apis.haravan.com/com/products/123.json?fields=id')).toBe('/com/products/:id.json');
    expect(normalizeEndpoint('/web/blogs/9/articles/77.json')).toBe('/web/blogs/:id/articles/:id.json');
  });
});

describe('httpRequest', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    apiMonitor.reset();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('retry GET khi 503 rồi thành công', async () => {
    fetchMock.mockResolvedValueOnce(res(503)).mockResolvedValueOnce(res(200, '{"a":1}'));
    const r = await httpRequest('https://x.test/a/1.json', { service: 't', retry: { baseDelayMs: 1 } });
    expect(r.ok).toBe(true);
    expect(r.attempts).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const ep = apiMonitor.snapshot().endpoints[0];
    expect(ep?.endpoint).toBe('/a/:id.json');
    expect(ep?.retries).toBe(1);
    expect(ep?.errors).toBe(0);
  });

  it('không retry POST khi 500', async () => {
    fetchMock.mockResolvedValue(res(500));
    const r = await httpRequest('https://x.test/p', { service: 't', method: 'POST', body: '{}', retry: { baseDelayMs: 1 } });
    expect(r.ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(apiMonitor.snapshot().endpoints[0]?.errors).toBe(1);
  });

  it('retry POST khi 429 theo Retry-After', async () => {
    fetchMock.mockResolvedValueOnce(res(429, '', { 'retry-after': '0' })).mockResolvedValueOnce(res(201));
    const r = await httpRequest('https://x.test/p', { service: 't', method: 'POST', body: '{}' });
    expect(r.status).toBe(201);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('timeout trả error=timeout, không throw', async () => {
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const r = await httpRequest('https://x.test/slow', { service: 't', timeoutMs: 20, retry: false });
    expect(r.ok).toBe(false);
    expect(r.error).toBe('timeout');
    expect(apiMonitor.snapshot().endpoints[0]?.timeouts).toBe(1);
    expect(apiMonitor.snapshot().inflight).toHaveLength(0);
  });

  it('network error trả status 0', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    const r = await httpRequest('https://x.test/n', { service: 't', retry: { attempts: 2, baseDelayMs: 1 } });
    expect(r.status).toBe(0);
    expect(r.error).toBe('network');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('caller abort dừng ngay, không retry', async () => {
    const ac = new AbortController();
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const p = httpRequest('https://x.test/c', { service: 't', signal: ac.signal });
    ac.abort();
    const r = await p;
    expect(r.error).toBe('aborted');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
