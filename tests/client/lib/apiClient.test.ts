import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, buildUrl } from '@/client/lib/apiClient.js';

describe('buildUrl', () => {
  it('bỏ giá trị rỗng', () => {
    expect(buildUrl('/api/x', { a: 1, b: '', c: null, d: 'y' })).toBe('/api/x?a=1&d=y');
  });
});

describe('apiRequest', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'debug').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('gộp GET trùng đang chạy', async () => {
    fetchMock.mockImplementation(async () => new Response('{"v":1}', { status: 200 }));
    const [a, b] = await Promise.all([apiRequest('/api/a'), apiRequest('/api/a')]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(a.data).toEqual({ v: 1 });
    expect(b.data).toEqual({ v: 1 });
  });

  it('lấy serverError + request id khi lỗi', async () => {
    fetchMock.mockResolvedValue(
      new Response('{"error":"bad_input"}', { status: 400, headers: { 'x-request-id': 'r1' } }),
    );
    const r = await apiRequest('/api/b', { json: { x: 1 } });
    expect(r.ok).toBe(false);
    expect(r.error).toBe('http');
    expect(r.serverError).toBe('bad_input');
    expect(r.requestId).toBe('r1');
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: 'POST', credentials: 'include' });
  });
});
