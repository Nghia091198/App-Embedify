import { describe, expect, it, vi } from 'vitest';
import type { Request } from 'express';
import { verifyHaravanWebhook, verifyHubToken } from '@/server/haravan/webhook/verify.js';

function reqWith(raw: string, hmacHeader?: string): Request & { rawBody?: Buffer } {
  return {
    rawBody: Buffer.from(raw),
    get(name: string) {
      const n = name.toLowerCase();
      if (n === 'x-haravan-hmacsha256') return hmacHeader ?? undefined;
      return undefined;
    },
  } as Request & { rawBody?: Buffer };
}

describe('verifyHubToken', () => {
  it('fails in production when expected token is missing', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('HARAVAN_WEBHOOK_VERIFY_TOKEN', '');
    expect(verifyHubToken('abc')).toBe(false);
  });

  it('accepts exact token match', () => {
    vi.stubEnv('HARAVAN_WEBHOOK_VERIFY_TOKEN', 'secret-token');
    expect(verifyHubToken('secret-token')).toBe(true);
    expect(verifyHubToken('secret-token-x')).toBe(false);
  });
});

describe('verifyHaravanWebhook', () => {
  it('verifies valid hmac header', async () => {
    vi.stubEnv('HARAVAN_CLIENT_SECRET', 'top-secret');
    const crypto = await import('node:crypto');
    const body = '{"ok":1}';
    const digest = crypto.createHmac('sha256', 'top-secret').update(Buffer.from(body)).digest('base64');
    expect(verifyHaravanWebhook(reqWith(body, digest))).toBe(true);
  });

  it('rejects invalid hmac header', async () => {
    vi.stubEnv('HARAVAN_CLIENT_SECRET', 'top-secret');
    const crypto = await import('node:crypto');
    const body = '{"ok":1}';
    const digest = crypto.createHmac('sha256', 'wrong-secret').update(Buffer.from(body)).digest('base64');
    expect(verifyHaravanWebhook(reqWith(body, digest))).toBe(false);
  });

  it('fails closed in production when secret missing', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('HARAVAN_CLIENT_SECRET', '');
    expect(verifyHaravanWebhook(reqWith('{"ok":1}', 'abc'))).toBe(false);
  });

  it('rejects when header missing', () => {
    vi.stubEnv('HARAVAN_CLIENT_SECRET', 'top-secret');
    expect(verifyHaravanWebhook(reqWith('{"ok":1}'))).toBe(false);
  });
});
