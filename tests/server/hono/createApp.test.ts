import { zValidator } from '@hono/zod-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const { logMock } = vi.hoisted(() => ({
  logMock: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));
vi.mock('@/server/lib/logger.js', () => ({ logger: logMock }));

import { createHonoApp } from '@/server/hono/createApp';
import { validationHook } from '@/server/hono/validation';
import { getRequestContext } from '@/server/lib/requestContext';

const TRACE = '4bf92f3577b34da6a3ce929d0e0e4736';

function buildApp() {
  const app = createHonoApp();
  app.get('/api/items/:id', (c) => c.json({ ctx: getRequestContext() }));
  app.get('/boom', function boom() {
    throw new Error('db down');
  });
  app.post('/api/things', zValidator('json', z.object({ name: z.string().min(1), qty: z.number() }), validationHook), (c) =>
    c.json(c.req.valid('json')),
  );
  return app;
}

describe('createHonoApp — truy vết & log', () => {
  beforeEach(() => vi.clearAllMocks());

  it('trả x-request-id + traceparent; giữ trace-id của bên gọi', async () => {
    const res = await buildApp().request('/api/items/5', {
      headers: { traceparent: `00-${TRACE}-00f067aa0ba902b7-01`, 'x-request-id': 'req-abcdef12' },
    });
    expect(res.headers.get('x-request-id')).toBe('req-abcdef12');
    expect(res.headers.get('traceparent')).toMatch(new RegExp(`^00-${TRACE}-[0-9a-f]{16}-01$`));
  });

  it('handler chạy trong ngữ cảnh có request_id, trace_id và MẪU route', async () => {
    const res = await buildApp().request('/api/items/5', { headers: { traceparent: `00-${TRACE}-00f067aa0ba902b7-01` } });
    const { ctx } = (await res.json()) as { ctx: Record<string, unknown> };
    expect(ctx).toMatchObject({ traceId: TRACE, method: 'GET', route: '/api/items/:id' });
    expect(String(ctx.requestId)).toBe(res.headers.get('x-request-id'));
  });

  it('log truy cập 1 dòng/request: method, path, status, thời gian', async () => {
    await buildApp().request('/api/items/5');
    expect(logMock.info).toHaveBeenCalledWith(
      'request',
      expect.objectContaining({ method: 'GET', path: '/api/items/5', status: 200, duration_ms: expect.any(Number) }),
    );
  });

  it('lỗi không bắt → 500 internal_error kèm request_id; log logger(tên handler, mẫu route, err)', async () => {
    const res = await buildApp().request('/boom');
    const body = (await res.json()) as Record<string, unknown>;
    expect(res.status).toBe(500);
    expect(body).toEqual({ error: 'internal_error', request_id: res.headers.get('x-request-id') });
    expect(logMock).toHaveBeenCalledWith('boom', '/boom', expect.any(Error), expect.objectContaining({ method: 'GET' }));
    expect(logMock.error).toHaveBeenCalledWith('request', expect.objectContaining({ status: 500 }));
  });

  it('không có route → 404 not_found kèm request_id', async () => {
    const res = await buildApp().request('/api/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: 'not_found', request_id: expect.any(String) });
  });

  it('body sai → 400 invalid_body + danh sách trường sai; log KHÔNG chứa giá trị gửi lên', async () => {
    const res = await buildApp().request('/api/things', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '', qty: 'bí-mật-của-khách' }),
    });
    const body = (await res.json()) as { error: string; issues: Array<{ path: string }> };
    expect(res.status).toBe(400);
    expect(body.error).toBe('invalid_body');
    expect(body.issues.map((i) => i.path).sort()).toEqual(['name', 'qty']);
    expect(logMock.warn).toHaveBeenCalledWith('validation failed', expect.objectContaining({ target: 'json' }));
    expect(JSON.stringify(logMock.warn.mock.calls)).not.toContain('bí-mật-của-khách');
  });

  it('body đúng → handler nhận dữ liệu đã kiểm tra', async () => {
    const res = await buildApp().request('/api/things', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Áo', qty: 2 }),
    });
    expect(await res.json()).toEqual({ name: 'Áo', qty: 2 });
  });
});
