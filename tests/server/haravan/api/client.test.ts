import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OmniEndpoints, withQuery } from '@/server/haravan/api/endpoints.js';
import { createOmniClient } from '@/server/haravan/api/client.js';

vi.mock('@/server/lib/logger.js', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe('OmniEndpoints', () => {
  it('encode id để chặn path traversal', () => {
    expect(OmniEndpoints.product('1/../../shop')).toBe('/com/products/1%2F..%2F..%2Fshop.json');
  });

  it('dựng path theo loại nội dung + metafield', () => {
    expect(OmniEndpoints.content('page', '5')).toBe('/web/pages/5.json');
    expect(OmniEndpoints.content('article', '7', '3')).toBe('/web/blogs/3/articles/7.json');
    expect(OmniEndpoints.metafield('product', '9', undefined, 11)).toBe('/com/products/9/metafields/11.json');
  });

  it('withQuery bỏ giá trị rỗng', () => {
    expect(withQuery('/web/pages.json', { page: 1, q: '', x: null, published_status: 'any' })).toBe(
      '/web/pages.json?page=1&published_status=any',
    );
  });
});

describe('createOmniClient', () => {
  const fetchMock = vi.fn();
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => vi.unstubAllGlobals());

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
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://apis.haravan.com/web/blogs/3/articles/7.json');
    expect(r.data?.body_html).toBe('<p>x</p>');
  });

  it('content.update bọc đúng envelope', async () => {
    fetchMock.mockResolvedValue(json(200, { page: { id: 5 } }));
    await createOmniClient('tok').content.update('page', '5', undefined, { id: 5, body_html: 'new' });
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe('PUT');
    expect(JSON.parse(String(init.body))).toEqual({ page: { id: 5, body_html: 'new' } });
  });

  it('article thiếu blog_id → invalid_input, không gọi mạng', async () => {
    const r = await createOmniClient('tok').content.get('article', '7');
    expect(r).toMatchObject({ ok: false, error: 'invalid_input', hint: 'blog_id_required' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('401 → gọi onUnauthorized và trả hint', async () => {
    fetchMock.mockResolvedValue(json(401, { errors: 'Unauthorized' }));
    const onUnauthorized = vi.fn();
    const r = await createOmniClient('tok', { onUnauthorized }).shop.get();
    expect(r.ok).toBe(false);
    expect(r.data).toBeNull();
    expect(r.hint).toContain('Unauthorized');
    expect(onUnauthorized).toHaveBeenCalledWith('/com/shop.json');
  });
});
