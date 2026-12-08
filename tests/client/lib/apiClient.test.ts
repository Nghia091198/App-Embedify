import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_MAX_RETRIES, apiRequest, buildUrl, retryDelayMs } from '@/client/lib/apiClient.js';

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

  it('thử lại tối đa 3 lần, chờ tăng dần 0,8s → 1,6s → 3,2s', () => {
    expect(API_MAX_RETRIES).toBe(3);
    expect([1, 2, 3].map(retryDelayMs)).toEqual([800, 1600, 3200]);
  });

  it('GET lỗi 503 thì tự thử lại và trả kết quả lần thành công', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('{"error":"service_unavailable"}', { status: 503 }))
      .mockResolvedValueOnce(new Response('{"v":2}', { status: 200 }));
    const r = await apiRequest('/api/retry-503');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(r.ok).toBe(true);
    expect(r.data).toEqual({ v: 2 });
  });

  it('GET lỗi mạng liên tục: gọi tổng cộng 4 lần (1 + 3 lần thử lại) rồi trả lỗi', async () => {
    vi.useFakeTimers();
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const pending = apiRequest('/api/retry-network');
    await vi.advanceTimersByTimeAsync(800 + 1600 + 3200);
    const r = await pending;
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(r.error).toBe('network');
    vi.useRealTimers();
  });

  it('lỗi 2 lần rồi thành công ở lần thử lại thứ 2 thì dừng, không gọi thêm', async () => {
    vi.useFakeTimers();
    fetchMock
      .mockResolvedValueOnce(new Response('', { status: 504 }))
      .mockResolvedValueOnce(new Response('', { status: 502 }))
      .mockResolvedValue(new Response('{"v":3}', { status: 200 }));
    const pending = apiRequest('/api/retry-twice');
    await vi.advanceTimersByTimeAsync(800 + 1600);
    const r = await pending;
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(r.data).toEqual({ v: 3 });
    vi.useRealTimers();
  });

  it('không thử lại khi lỗi 4xx/500 hoặc với POST', async () => {
    fetchMock.mockResolvedValue(new Response('{"error":"bad"}', { status: 400 }));
    await apiRequest('/api/no-retry-400');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response('{"error":"down"}', { status: 503 }));
    await apiRequest('/api/no-retry-post', { json: { a: 1 } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('người dùng đã huỷ thì không thử lại', async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation(async () => {
      controller.abort();
      throw new DOMException('aborted', 'AbortError');
    });
    const r = await apiRequest('/api/aborted', { signal: controller.signal });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(r.error).toBe('aborted');
  });

  it('tắt retry thì chỉ gọi 1 lần', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 504 }));
    await apiRequest('/api/off', { retry: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
