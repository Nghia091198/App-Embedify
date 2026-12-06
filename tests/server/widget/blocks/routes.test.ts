import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getHaravanSessionById, updateSessionTokens, refreshTokens, loadContentBlocks, saveContentBlocks } = vi.hoisted(() => ({
  getHaravanSessionById: vi.fn(),
  updateSessionTokens: vi.fn(),
  refreshTokens: vi.fn(),
  loadContentBlocks: vi.fn(),
  saveContentBlocks: vi.fn(),
}));

vi.mock('@/server/db/sessionStore.js', () => ({ getHaravanSessionById, updateSessionTokens }));
vi.mock('@/server/haravan/auth/oauth.js', () => ({ refreshTokens }));
vi.mock('@/server/widget/blocks/loadContentBlocks.js', () => ({ loadContentBlocks }));
vi.mock('@/server/widget/blocks/saveContentBlocks.js', () => ({ saveContentBlocks }));
vi.mock('@/server/widget/contents/loadAdminContentList.js', () => ({
  loadAdminContentList: vi.fn(),
  DatabaseUnavailableError: class DatabaseUnavailableError extends Error {},
}));
vi.mock('@/server/widget/publicApi/handlers.js', () => ({ loadPublicBlocks: vi.fn() }));
vi.mock('@/server/api/storefrontProxy.js', () => ({ addToStorefrontCart: vi.fn() }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { buildHonoApp, HONO_ROUTES } from '@/server/hono/app';
import { logger } from '@/server/lib/logger.js';
import { ApiRoute } from '@/shared/constants/apiRoutes';

const ORG_ID = '200000883969';
const BLOCKS_URL = '/api/admin/contents/product/555/blocks';

function sessionRow() {
  return {
    id: 'sess-1',
    user_sub: 'user-1',
    user_email: null,
    user_name: null,
    orgid: ORG_ID,
    orgname: 'Shop',
    access_token: 'access-1',
    id_token: null,
    refresh_token: 'refresh-1',
    token_expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    scope: null,
    shop_info: null,
  };
}

function request(method: 'GET' | 'PUT', url: string, body?: unknown, headers: Record<string, string> = {}, cookie: string | null = 'wg_sid=sess-1') {
  return buildHonoApp().request(url, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('GET · PUT /api/admin/contents/:type/:id/blocks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getHaravanSessionById.mockResolvedValue(sessionRow());
    loadContentBlocks.mockResolvedValue({ kind: 'ok', body: { blocks: [], haravan_has_widget_markup: false } });
    saveContentBlocks.mockResolvedValue({ kind: 'ok', body: { ok: true, blocks: [], haravan_touched: true } });
  });

  afterEach(() => vi.unstubAllEnvs());

  it('đã đăng ký trong HONO_ROUTES; route block cũ không còn trong ApiRoute', () => {
    expect(ApiRoute.AdminContentBlocks).toBe('/api/admin/contents/:type/:id/blocks');
    expect(HONO_ROUTES).toContain(ApiRoute.AdminContentBlocks);
    expect(Object.keys(ApiRoute)).not.toContain('AdminBlocks');
    expect(Object.keys(ApiRoute)).not.toContain('AdminBlocksOfContent');
  });

  describe.each(['GET', 'PUT'] as const)('%s — session', (method) => {
    const body = method === 'PUT' ? { blocks: [] } : undefined;

    it('thiếu cookie → 401 unauthorized', async () => {
      const res = await request(method, BLOCKS_URL, body, {}, null);
      expect(res.status).toBe(401);
      expect(await res.json()).toMatchObject({ error: 'unauthorized', request_id: expect.any(String) });
      expect(loadContentBlocks).not.toHaveBeenCalled();
      expect(saveContentBlocks).not.toHaveBeenCalled();
    });

    it('type sai → 400 bad_params', async () => {
      const res = await request(method, '/api/admin/contents/articles/5/blocks', body);
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: 'bad_params', issues: [{ path: 'type' }] });
    });
  });

  describe('GET', () => {
    it('chuyển content từ đường dẫn và blog_id từ query (đã cắt khoảng trắng); no-store', async () => {
      const res = await request('GET', '/api/admin/contents/article/77/blocks?blog_id=%20123%20');
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(loadContentBlocks).toHaveBeenCalledWith({
        shop: expect.objectContaining({ orgId: ORG_ID, token: 'access-1' }),
        content: { type: 'article', id: '77', blogId: '123' },
      });
    });

    it('blog_id rỗng thì bỏ qua', async () => {
      await request('GET', `${BLOCKS_URL}?blog_id=`);
      expect(loadContentBlocks).toHaveBeenCalledWith(expect.objectContaining({ content: { type: 'product', id: '555', blogId: undefined } }));
    });

    it('trả nguyên body, kể cả _cleanup và haravan_has_widget_markup', async () => {
      loadContentBlocks.mockResolvedValue({
        kind: 'ok',
        body: { blocks: [], haravan_has_widget_markup: true, _cleanup: { removed: 2 } },
      });
      const res = await request('GET', BLOCKS_URL);
      expect(await res.json()).toEqual({ blocks: [], haravan_has_widget_markup: true, _cleanup: { removed: 2 } });
    });

    it('bài viết thiếu blog → 400 blog_id_required', async () => {
      loadContentBlocks.mockResolvedValue({ kind: 'rejected', code: 'blog_id_required' });
      const res = await request('GET', '/api/admin/contents/article/5/blocks');
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: 'blog_id_required' });
    });

    it('lỗi không bắt → 500 internal_error, log đúng tên hàm và mẫu route', async () => {
      loadContentBlocks.mockRejectedValue(new Error('db down'));
      const res = await request('GET', BLOCKS_URL);
      expect(res.status).toBe(500);
      expect(await res.json()).toMatchObject({ error: 'internal_error' });
      expect(logger).toHaveBeenCalledWith('getAdminBlocks', '/api/admin/contents/:type/:id/blocks', expect.any(Error), expect.anything());
    });
  });

  describe('PUT', () => {
    it('thiếu blocks → 400 invalid_body', async () => {
      const res = await request('PUT', BLOCKS_URL, { content_title: 'x' });
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: 'invalid_body', issues: [{ path: 'blocks' }] });
      expect(saveContentBlocks).not.toHaveBeenCalled();
    });

    it('blocks sai kiểu → 400 invalid_body', async () => {
      const res = await request('PUT', BLOCKS_URL, { blocks: 'x' });
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: 'invalid_body' });
    });

    it('content lấy từ đường dẫn, body không ghi đè được content_type, content_id, blog_id', async () => {
      await request(
        'PUT',
        '/api/admin/contents/article/77/blocks?blog_id=9',
        {
          content_type: 'product',
          content_id: '999',
          blog_id: '1',
          content_title: '  Bài viết  ',
          content_thumbnail: 'https://cdn/x.png',
          touch_haravan: false,
          blocks: [{ position: 'after_p_1' }],
        },
      );
      const input = saveContentBlocks.mock.calls[0]?.[0] as { content: unknown; body: Record<string, unknown> };
      expect(input.content).toEqual({ type: 'article', id: '77', blogId: '9' });
      expect(input.body).toEqual({
        content_title: 'Bài viết',
        content_thumbnail: 'https://cdn/x.png',
        touch_haravan: false,
        blocks: [{ position: 'after_p_1' }],
      });
    });

    it('thiếu title và thumbnail thì mặc định rỗng', async () => {
      await request('PUT', BLOCKS_URL, { blocks: [] });
      expect((saveContentBlocks.mock.calls[0]?.[0] as { body: Record<string, unknown> }).body).toMatchObject({
        content_title: '',
        content_thumbnail: '',
      });
    });

    it('trả nguyên body kết quả, no-store', async () => {
      saveContentBlocks.mockResolvedValue({
        kind: 'ok',
        body: { ok: true, blocks: [{ id: 'b1' }], haravan_touched: true, history_events: 1 },
      });
      const res = await request('PUT', BLOCKS_URL, { blocks: [] });
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(await res.json()).toEqual({ ok: true, blocks: [{ id: 'b1' }], haravan_touched: true, history_events: 1 });
    });

    it.each([
      ['blog_id_required', 400],
      ['too_many_blocks', 400],
      ['too_many_products', 400],
    ])('bị từ chối %s → %i', async (code, status) => {
      saveContentBlocks.mockResolvedValue({ kind: 'rejected', code });
      const res = await request('PUT', BLOCKS_URL, { blocks: [] });
      expect(res.status).toBe(status);
      expect(await res.json()).toMatchObject({ error: code });
    });

    it('origin app: APP_ORIGIN trước, rồi x-forwarded-*, rồi Host', async () => {
      vi.stubEnv('APP_ORIGIN', 'https://app.example.com/');
      await request('PUT', BLOCKS_URL, { blocks: [] }, { 'x-forwarded-host': 'proxy.test' });
      expect(saveContentBlocks.mock.calls[0]?.[0]).toMatchObject({ appOrigin: { origin: 'https://app.example.com', source: 'env' } });

      vi.stubEnv('APP_ORIGIN', '');
      await request('PUT', BLOCKS_URL, { blocks: [] }, { 'x-forwarded-host': 'proxy.test', 'x-forwarded-proto': 'https' });
      expect(saveContentBlocks.mock.calls[1]?.[0]).toMatchObject({ appOrigin: { origin: 'https://proxy.test', source: 'request' } });

      await request('PUT', BLOCKS_URL, { blocks: [] }, { host: 'internal:8090' });
      expect(saveContentBlocks.mock.calls[2]?.[0]).toMatchObject({ appOrigin: { origin: 'http://internal:8090', source: 'request' } });
    });

    it('body lớn hơn 4MB → 413', async () => {
      const res = await request('PUT', BLOCKS_URL, { blocks: [{ title: 'x'.repeat(4 * 1024 * 1024 + 16) }] });
      expect(res.status).toBe(413);
      expect(saveContentBlocks).not.toHaveBeenCalled();
    });

    it('lỗi không bắt → 500 internal_error, log putAdminBlocks', async () => {
      saveContentBlocks.mockRejectedValue(new Error('haravan down'));
      const res = await request('PUT', BLOCKS_URL, { blocks: [] });
      expect(res.status).toBe(500);
      expect(logger).toHaveBeenCalledWith('putAdminBlocks', '/api/admin/contents/:type/:id/blocks', expect.any(Error), expect.anything());
    });
  });
});
