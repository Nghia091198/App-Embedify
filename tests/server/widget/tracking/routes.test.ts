import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  insertWidgetEvents: vi.fn(),
  isInstalled: vi.fn(),
  warn: vi.fn(),
  debug: vi.fn(),
}));
vi.mock('@/server/db/widgetEvents.js', () => ({ insertWidgetEvents: mocks.insertWidgetEvents }));
vi.mock('@/server/widget/tracking/installedOrg.js', () => ({ installedOrgs: { isInstalled: mocks.isInstalled } }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: mocks.debug, info: vi.fn(), warn: mocks.warn, error: vi.fn(), child: vi.fn() }),
}));

import { createHonoApp } from '@/server/hono/createApp';
import { createRateLimiter } from '@/server/lib/rateLimit';
import { buildHonoApp } from '@/server/hono/app';
import { registerTrackingRoutes } from '@/server/widget/tracking/routes';

const URL_PATH = '/api/t/events';
const KNOWN_ORG = '200000883969';

function event(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    event_id: 'evt_AbCdEf012345',
    type: 'product_click',
    org_id: KNOWN_ORG,
    content_type: 'article',
    content_id: '123',
    block_index: 0,
    product_id: '5005',
    visitor_id: 'visitorAbCdEf123456',
    render_mode: 'iframe',
    source: 'block',
    method: 'direct',
    occurred_at: Date.now(),
    ...overrides,
  };
}

let ipCounter = 0;
function nextIp(): string {
  ipCounter += 1;
  return `203.0.113.${ipCounter}`;
}

interface PostOptions {
  contentType?: string;
  ip?: string;
  app?: { request: (input: string, init?: RequestInit) => Response | Promise<Response> };
}

function post(body: string, { contentType = 'text/plain;charset=UTF-8', ip = nextIp(), app = buildHonoApp() }: PostOptions = {}) {
  return app.request(URL_PATH, {
    method: 'POST',
    headers: { 'Content-Type': contentType, 'x-real-ip': ip, 'Content-Length': String(Buffer.byteLength(body)) },
    body,
  });
}

const batch = (...events: Array<Record<string, unknown>>) => JSON.stringify({ events });

describe('POST /api/t/events (public, hợp đồng với shop)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('TRACKING_ENABLED', 'true');
    mocks.isInstalled.mockImplementation(async (orgId: string) => orgId === KNOWN_ORG);
    mocks.insertWidgetEvents.mockResolvedValue(undefined);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('tracking tắt → 204, không ghi, kể cả khi body rác; luôn no-store', async () => {
    vi.stubEnv('TRACKING_ENABLED', 'false');
    const res = await post('not json at all');
    expect(res.status).toBe(204);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(mocks.insertWidgetEvents).not.toHaveBeenCalled();
    expect(mocks.isInstalled).not.toHaveBeenCalled();
  });

  it('thiếu biến TRACKING_ENABLED → 204, không ghi', async () => {
    vi.stubEnv('TRACKING_ENABLED', undefined);
    const res = await post(batch(event()));
    expect(res.status).toBe(204);
    expect(mocks.insertWidgetEvents).not.toHaveBeenCalled();
  });

  it('text/plain (sendBeacon) hợp lệ → 204 và ghi đúng dòng', async () => {
    const occurredAt = Date.now() - 2_000;
    const res = await post(batch(event({ occurred_at: occurredAt, variant_id: '9001000001', quantity: 2 })));
    expect(res.status).toBe(204);
    expect(await res.text()).toBe('');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(mocks.insertWidgetEvents).toHaveBeenCalledTimes(1);
    expect(mocks.insertWidgetEvents.mock.calls[0]?.[0]).toEqual([
      expect.objectContaining({
        event_id: 'evt_AbCdEf012345',
        org_id: KNOWN_ORG,
        product_id: '5005',
        variant_id: '9001000001',
        quantity: 2,
        occurred_at: new Date(occurredAt).toISOString(),
      }),
    ]);
  });

  it('application/json cũng được nhận', async () => {
    const res = await post(batch(event()), { contentType: 'application/json' });
    expect(res.status).toBe(204);
    expect(mocks.insertWidgetEvents).toHaveBeenCalledTimes(1);
  });

  it('CORS mở và preflight không cần session', async () => {
    const preflight = await buildHonoApp().request(URL_PATH, {
      method: 'OPTIONS',
      headers: { Origin: 'https://shop.test', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe('*');
    expect(preflight.headers.get('access-control-allow-methods')).toContain('POST');
    const res = await post(batch(event()));
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
  });

  it('body lớn hơn 16 KB → 413 payload_too_large, không ghi', async () => {
    const res = await post(batch(event({ content_id: 'x'.repeat(17 * 1024) })));
    expect(res.status).toBe(413);
    expect(await res.json()).toMatchObject({ error: 'payload_too_large', request_id: expect.any(String) });
    expect(mocks.insertWidgetEvents).not.toHaveBeenCalled();
  });

  it('JSON hỏng → 400 invalid_body', async () => {
    const res = await post('{"events": [');
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'invalid_body', request_id: expect.any(String) });
    expect(mocks.insertWidgetEvents).not.toHaveBeenCalled();
  });

  it.each([
    ['thiếu trường', batch(event({ product_id: undefined }))],
    ['sai kiểu', batch(event({ block_index: '0' }))],
    ['type lạ', batch(event({ type: 'impression' }))],
    ['batch rỗng', batch()],
    ['không có events', JSON.stringify({})],
  ])('sai schema (%s) → 400', async (_name, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'invalid_body' });
    expect(mocks.insertWidgetEvents).not.toHaveBeenCalled();
  });

  it('batch 21 sự kiện → 400; 20 sự kiện → 204', async () => {
    const make = (count: number) =>
      batch(...Array.from({ length: count }, (_, index) => event({ event_id: `evt_${String(index).padStart(8, '0')}` })));
    expect((await post(make(21))).status).toBe(400);
    expect(mocks.insertWidgetEvents).not.toHaveBeenCalled();
    expect((await post(make(20))).status).toBe(204);
    expect(mocks.insertWidgetEvents.mock.calls[0]?.[0]).toHaveLength(20);
  });

  it('gửi lặp cùng event_id: dùng upsert bỏ qua trùng (DB không đếm đôi), route vẫn 204', async () => {
    const body = batch(event());
    expect((await post(body)).status).toBe(204);
    expect((await post(body)).status).toBe(204);
    expect(mocks.insertWidgetEvents).toHaveBeenCalledTimes(2);
    for (const call of mocks.insertWidgetEvents.mock.calls) {
      expect((call[0] as Array<{ event_id: string }>)[0]?.event_id).toBe('evt_AbCdEf012345');
    }
  });

  it('org lạ → 204 lặng lẽ, không ghi', async () => {
    const res = await post(batch(event({ org_id: '999' })));
    expect(res.status).toBe(204);
    expect(mocks.insertWidgetEvents).not.toHaveBeenCalled();
  });

  it('batch lẫn org lạ → chỉ ghi sự kiện của shop đang cài', async () => {
    const res = await post(batch(event(), event({ event_id: 'evt_unknownorg01', org_id: '999' })));
    expect(res.status).toBe(204);
    const rows = mocks.insertWidgetEvents.mock.calls[0]?.[0] as Array<{ org_id: string }>;
    expect(rows.map((row) => row.org_id)).toEqual([KNOWN_ORG]);
  });

  it('lỗi DB → 500 internal_error, không lộ chi tiết', async () => {
    mocks.insertWidgetEvents.mockRejectedValue(new Error('db down'));
    const res = await post(batch(event()));
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ error: 'internal_error' });
  });
});

describe('giới hạn theo IP của /api/t/events', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('TRACKING_ENABLED', 'true');
    mocks.isInstalled.mockResolvedValue(true);
    mocks.insertWidgetEvents.mockResolvedValue(undefined);
  });
  afterEach(() => vi.unstubAllEnvs());

  function smallApp(limit: number) {
    const app = createHonoApp();
    registerTrackingRoutes(app, createRateLimiter({ limit, windowMs: 60_000, maxKeys: 100 }));
    return app;
  }

  it('quá giới hạn → 429 rate_limited + Retry-After, logger.warn kèm org_id, không ghi', async () => {
    const app = smallApp(2);
    const ip = nextIp();
    expect((await post(batch(event()), { app, ip })).status).toBe(204);
    expect((await post(batch(event()), { app, ip })).status).toBe(204);
    mocks.insertWidgetEvents.mockClear();
    const blocked = await post(batch(event()), { app, ip });
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toMatchObject({ error: 'rate_limited', request_id: expect.any(String) });
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
    expect(mocks.insertWidgetEvents).not.toHaveBeenCalled();
    expect(mocks.warn).toHaveBeenCalledWith('track events rate limited', expect.objectContaining({ org_id: KNOWN_ORG }));
  });

  it('org_id rác trong body bị chặn không được ghi vào log', async () => {
    const app = smallApp(1);
    const ip = nextIp();
    await post(batch(event()), { app, ip });
    await post(batch(event({ org_id: '<script>alert(1)</script>' })), { app, ip });
    const call = mocks.warn.mock.calls.find((item) => item[0] === 'track events rate limited');
    expect(call?.[1]).toMatchObject({ org_id: undefined });
  });

  it('body không đọc được vẫn bị chặn đúng, log không có org_id', async () => {
    const app = smallApp(1);
    const ip = nextIp();
    await post('garbage', { app, ip });
    const blocked = await post('garbage', { app, ip });
    expect(blocked.status).toBe(429);
    const limited = mocks.warn.mock.calls.filter((item) => item[0] === 'track events rate limited');
    expect(limited).toHaveLength(1);
    expect(limited[0]?.[1]).toMatchObject({ org_id: undefined });
  });

  it('IP khác nhau đếm riêng', async () => {
    const app = smallApp(1);
    expect((await post(batch(event()), { app, ip: nextIp() })).status).toBe(204);
    expect((await post(batch(event()), { app, ip: nextIp() })).status).toBe(204);
  });

  it('tracking tắt thì không tính vào giới hạn', async () => {
    vi.stubEnv('TRACKING_ENABLED', 'false');
    const app = smallApp(1);
    const ip = nextIp();
    expect((await post(batch(event()), { app, ip })).status).toBe(204);
    expect((await post(batch(event()), { app, ip })).status).toBe(204);
  });

  it('mặc định: 600 request / 60 giây / IP — request thứ 601 bị chặn', async () => {
    const ip = nextIp();
    const app = buildHonoApp();
    const body = batch(event());
    let blockedAt = 0;
    for (let i = 1; i <= 601; i += 1) {
      const res = await post(body, { app, ip });
      if (res.status === 429) {
        blockedAt = i;
        break;
      }
    }
    expect(blockedAt).toBe(601);
  });
});
