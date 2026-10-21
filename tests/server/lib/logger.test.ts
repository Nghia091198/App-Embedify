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
});
