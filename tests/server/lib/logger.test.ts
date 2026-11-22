import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { logger, sanitize } from '@/server/lib/logger.js';
import { runWithRequestContext } from '@/server/lib/requestContext.js';

describe('sanitize', () => {
  it('ẩn field nhạy cảm, giữ field thường', () => {
    const out = sanitize({ access_token: 'abc', nested: { Authorization: 'Bearer x', ok: 1 } }) as Record<string, unknown>;
    expect(out.access_token).toBe('[REDACTED]');
    expect(out.nested).toEqual({ Authorization: '[REDACTED]', ok: 1 });
  });

  it('serialize Error và chống vòng lặp', () => {
    const o: Record<string, unknown> = { err: new Error('boom') };
    o.self = o;
    const out = sanitize(o) as Record<string, unknown>;
    expect((out.err as { message: string }).message).toBe('boom');
    expect(out.self).toBe('[Circular]');
  });
});

describe('logger', () => {
  const env = { ...process.env };
  beforeEach(() => {
    process.env.LOG_FORMAT = 'json';
    process.env.LOG_LEVEL = 'info';
  });
  afterEach(() => {
    process.env = { ...env };
    vi.restoreAllMocks();
  });

  it('gắn request_id/org_id từ context và bind của child', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    runWithRequestContext({ requestId: 'req-12345678', orgId: '42' }, () => {
      logger.child({ module: 'test' }).info('hello', { a: 1 });
    });
    const line = JSON.parse(String(spy.mock.calls[0]?.[0]));
    expect(line).toMatchObject({ level: 'info', msg: 'hello', module: 'test', a: 1, request_id: 'req-12345678', org_id: '42' });
  });

  it('lọc theo LOG_LEVEL', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    logger.debug('hidden');
    expect(spy).not.toHaveBeenCalled();
  });

  it("logger(fn, api, err): mức error, có fn + api + stack + trace_id + mẫu route từ context", () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    runWithRequestContext(
      { requestId: 'req-12345678', traceId: 'a'.repeat(32), route: '/api/admin/blocks', orgId: '42' },
      () => logger('adminPostBlocks', '/api/admin/blocks', new Error('db down'), { content_id: '5' }),
    );
    const line = JSON.parse(String(spy.mock.calls[0]?.[0]));
    expect(line).toMatchObject({
      level: 'error',
      msg: 'adminPostBlocks failed',
      fn: 'adminPostBlocks',
      api: '/api/admin/blocks',
      content_id: '5',
      request_id: 'req-12345678',
      trace_id: 'a'.repeat(32),
      route: '/api/admin/blocks',
      org_id: '42',
    });
    expect(line.err).toMatchObject({ name: 'Error', message: 'db down', stack: expect.stringContaining('db down') });
  });

  it('logger(fn, api) không có lỗi → mức info (mốc xử lý)', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    logger('adminSnippetInstall', '/api/admin/snippet/install');
    const line = JSON.parse(String(spy.mock.calls[0]?.[0]));
    expect(line).toMatchObject({ level: 'info', msg: 'adminSnippetInstall', fn: 'adminSnippetInstall' });
  });

  it('child giữ cú pháp logger(fn, api, err) và bind', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    logger.child({ module: 'webhook' })('handleProductUpdated', '/hook', new Error('x'));
    expect(JSON.parse(String(spy.mock.calls[0]?.[0]))).toMatchObject({ module: 'webhook', fn: 'handleProductUpdated' });
  });
});
