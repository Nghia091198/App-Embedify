import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/server/widget/publicApi/handlers.js', () => ({ loadPublicBlocks: vi.fn() }));
vi.mock('@/server/api/storefrontProxy.js', () => ({ addToStorefrontCart: vi.fn() }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { isApiDocsEnabled } from '@/server/docs/config';
import { buildOpenApiDocument } from '@/server/docs/openapi';
import { buildHonoApp, HONO_ROUTES } from '@/server/hono/app';
import { ApiRoute } from '@/shared/constants/apiRoutes';

interface Operation {
  tags: string[];
  parameters?: Array<{ name: string; in: string; required: boolean; schema: Record<string, unknown> }>;
  requestBody?: { content: Record<string, { schema: Record<string, unknown> }> };
  responses: Record<string, unknown>;
  security: unknown[];
}

type Document = {
  openapi: string;
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, unknown>; securitySchemes: Record<string, unknown> };
};

const documentOf = () => buildOpenApiDocument() as unknown as Document;

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('isApiDocsEnabled', () => {
  it('ngoài production thì bật mặc định', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('API_DOCS_ENABLED', '');
    expect(isApiDocsEnabled()).toBe(true);
  });

  it('production thì tắt mặc định', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('API_DOCS_ENABLED', '');
    expect(isApiDocsEnabled()).toBe(false);
  });

  it('API_DOCS_ENABLED=true bật được cả ở production; =false tắt cả ở dev', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('API_DOCS_ENABLED', ' TRUE ');
    expect(isApiDocsEnabled()).toBe(true);
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('API_DOCS_ENABLED', 'false');
    expect(isApiDocsEnabled()).toBe(false);
  });
});

describe('trang Swagger', () => {
  it('đường dẫn nằm dưới /api/ (Vite dev cũng chuyển tiếp) và đã đăng ký trong HONO_ROUTES', () => {
    expect(ApiRoute.ApiDocs).toBe('/api/docs');
    expect(ApiRoute.ApiDocsSpec).toBe('/api/docs/openapi.json');
    expect(HONO_ROUTES).toContain(ApiRoute.ApiDocs);
    expect(HONO_ROUTES).toContain(ApiRoute.ApiDocsSpec);
  });

  it('trang HTML tải Swagger UI, trỏ tới file spec, không cho công cụ tìm kiếm lập chỉ mục', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('API_DOCS_ENABLED', '');
    const res = await buildHonoApp().request(ApiRoute.ApiDocs);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/html');
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const html = await res.text();
    expect(html).toContain('swagger-ui-bundle.js');
    expect(html).toContain(`url: '${ApiRoute.ApiDocsSpec}'`);
    expect(html).toContain('<meta name="robots" content="noindex,nofollow">');
  });

  it('file spec trả JSON OpenAPI 3', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('API_DOCS_ENABLED', '');
    const res = await buildHonoApp().request(ApiRoute.ApiDocsSpec);
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');
    expect((await res.json()).openapi).toBe('3.0.3');
  });

  it('production chưa bật cờ → 404 cho cả trang và spec', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('API_DOCS_ENABLED', '');
    const app = buildHonoApp();
    expect((await app.request(ApiRoute.ApiDocs)).status).toBe(404);
    expect((await app.request(ApiRoute.ApiDocsSpec)).status).toBe(404);
  });

  it('production bật cờ API_DOCS_ENABLED=true → mở được', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('API_DOCS_ENABLED', 'true');
    expect((await buildHonoApp().request(ApiRoute.ApiDocs)).status).toBe(200);
  });

  it('không hiện ra ngoài: giao diện admin và index.html không nhắc tới trang này', () => {
    const roots = [resolve(process.cwd(), 'src/client'), resolve(process.cwd(), 'public')];
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const full = join(dir, name);
        return statSync(full).isDirectory() ? walk(full) : [full];
      });
    const files = [...roots.flatMap(walk), resolve(process.cwd(), 'index.html')].filter((file) => /\.(tsx?|js|html|css)$/.test(file));
    const offenders = files.filter((file) => /api\/docs|ApiDocs/.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });
});

describe('buildOpenApiDocument', () => {
  it('đổi :tham_số của đường dẫn sang {tham_số}', () => {
    const { paths } = documentOf();
    expect(paths['/api/admin/contents/{type}']).toBeDefined();
    expect(paths['/api/admin/contents/{type}/{id}/blocks']).toBeDefined();
    expect(Object.keys(paths).some((path) => path.includes(':'))).toBe(false);
  });

  it('mọi route Hono đã chuyển đều có trong tài liệu (trừ chính trang tài liệu)', () => {
    const { paths } = documentOf();
    const documented = new Set(Object.keys(paths));
    const missing = HONO_ROUTES.filter((route) => route !== ApiRoute.ApiDocs && route !== ApiRoute.ApiDocsSpec)
      .map((route) => route.replace(/:([A-Za-z0-9_]+)/g, '{$1}'))
      .filter((route) => !documented.has(route));
    expect(missing).toEqual([]);
  });

  it('không tự tài liệu hoá trang Swagger', () => {
    const { paths } = documentOf();
    expect(Object.keys(paths).some((path) => path.startsWith('/api/docs'))).toBe(false);
  });

  it('API admin cần cookie phiên và có phản hồi 401; API public thì không', () => {
    const { paths, components } = documentOf();
    const dashboard = paths[ApiRoute.AdminDashboard]?.get;
    expect(dashboard?.security).toEqual([{ sessionCookie: [] }]);
    expect(dashboard?.responses['401']).toBeDefined();
    const publicBlocks = paths[ApiRoute.WidgetBlocks]?.get;
    expect(publicBlocks?.security).toEqual([]);
    expect(publicBlocks?.responses['401']).toBeUndefined();
    expect(components.securitySchemes.sessionCookie).toMatchObject({ type: 'apiKey', in: 'cookie', name: 'wg_sid' });
  });

  it('tham số query lấy từ schema Zod: event-log có range, kind, content, q, page, format', () => {
    const operation = documentOf().paths[ApiRoute.AdminTrackingEventLog]?.get;
    const names = operation?.parameters?.map((parameter) => parameter.name);
    expect(names).toEqual(expect.arrayContaining(['range', 'kind', 'content', 'q', 'page', 'format']));
    const range = operation?.parameters?.find((parameter) => parameter.name === 'range');
    expect(range?.in).toBe('query');
    expect(range?.schema.enum).toEqual(['today', '7d', '30d', '6m']);
    const content = operation?.parameters?.find((parameter) => parameter.name === 'content');
    expect(content?.required).toBe(false);
  });

  it('tham số path được đánh dấu bắt buộc', () => {
    const operation = documentOf().paths['/api/admin/contents/{type}']?.get;
    const type = operation?.parameters?.find((parameter) => parameter.name === 'type');
    expect(type).toMatchObject({ in: 'path', required: true });
  });

  it('PUT block có requestBody; ingest tracking có requestBody và trả 204', () => {
    const { paths } = documentOf();
    expect(paths['/api/admin/contents/{type}/{id}/blocks']?.put?.requestBody?.content['application/json']).toBeDefined();
    const ingest = paths[ApiRoute.TrackEvents]?.post;
    expect(ingest?.requestBody?.content['application/json']?.schema).toBeDefined();
    expect(ingest?.responses['204']).toBeDefined();
  });

  it('mọi $ref trỏ tới schema có thật', () => {
    const document = documentOf();
    const refs = [...JSON.stringify(document).matchAll(/#\/components\/schemas\/([A-Za-z]+)/g)].map((match) => match[1] ?? '');
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) expect(document.components.schemas[ref], ref).toBeDefined();
  });

  it('event-log báo có thể tải CSV', () => {
    const responses = documentOf().paths[ApiRoute.AdminTrackingEventLog]?.get?.responses as Record<string, { content: Record<string, unknown> }>;
    expect(Object.keys(responses['200']?.content ?? {})).toEqual(['application/json', 'text/csv']);
  });
});
