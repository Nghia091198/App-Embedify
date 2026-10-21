import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createOmniClient } from '@/server/haravan/api/client.js';
import { logger } from '@/server/lib/logger.js';

vi.mock('@/server/lib/logger.js', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe('createOmniClient', () => {
  const fetchMock = vi.fn();
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const calledUrl = (i = 0) => fetchMock.mock.calls[i]?.[0] as string;

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => json(200, {}));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('encode id để chặn path traversal', async () => {
    await createOmniClient('tok').products.get('1/../../shop');
    expect(calledUrl()).toBe('https://apis.haravan.com/com/products/1%2F..%2F..%2Fshop.json');
  });

  it('dựng path theo loại nội dung', async () => {
    const omni = createOmniClient('tok');
    await omni.content.get('page', '5');
    await omni.content.get('article', '7', '3');
    await omni.content.get('product', '9');
    expect(calledUrl(0)).toBe('https://apis.haravan.com/web/pages/5.json');
    expect(calledUrl(1)).toBe('https://apis.haravan.com/web/blogs/3/articles/7.json');
    expect(calledUrl(2)).toBe('https://apis.haravan.com/com/products/9.json');
  });

  it('query bỏ giá trị rỗng', async () => {
    await createOmniClient('tok').pages.list({ page: 1, q: '', x: null, published_status: 'any' });
    expect(calledUrl()).toBe('https://apis.haravan.com/web/pages.json?page=1&published_status=any');
  });

  it('bóc envelope và gửi header chuẩn', async () => {
    fetchMock.mockResolvedValue(json(200, { product: { id: 1, title: 'A' } }));
    const r = await createOmniClient('tok').products.get(1);
    expect(r.ok).toBe(true);
    expect(r.data).toEqual({ id: 1, title: 'A' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://apis.haravan.com/com/products/1.json');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok', Accept: 'application/json' });
  });

  it('content.get chọn đúng endpoint + key theo loại', async () => {
    fetchMock.mockResolvedValue(json(200, { article: { id: 7, body_html: '<p>x</p>' } }));
    const r = await createOmniClient('tok').content.get('article', '7', '3');
    expect(calledUrl()).toBe('https://apis.haravan.com/web/blogs/3/articles/7.json');
    expect(r.data?.body_html).toBe('<p>x</p>');
  });

  it('content.update bọc đúng envelope', async () => {
    fetchMock.mockResolvedValue(json(200, { page: { id: 5 } }));
    await createOmniClient('tok').content.update('page', '5', undefined, { id: 5, body_html: 'new' });
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe('PUT');
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' });
    expect(JSON.parse(String(init.body))).toEqual({ page: { id: 5, body_html: 'new' } });
  });

  it('article thiếu blog_id → invalid_input, không gọi mạng', async () => {
    const r = await createOmniClient('tok').content.get('article', '7');
    expect(r).toMatchObject({ ok: false, error: 'invalid_input', hint: 'blog_id_required' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('401 → ghi log cảnh báo và trả hint', async () => {
    fetchMock.mockResolvedValue(json(401, { errors: 'Unauthorized' }));
    const r = await createOmniClient('tok').shop.get();
    expect(r.ok).toBe(false);
    expect(r.data).toBeNull();
    expect(r.hint).toContain('Unauthorized');
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('unauthorized'), { path: '/com/shop.json' });
  });
});
