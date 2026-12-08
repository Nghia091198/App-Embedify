import { describe, expect, it } from 'vitest';
import { normalizeEndpoint } from '@/server/lib/http/apiMonitor';

describe('normalizeEndpoint', () => {
  it('che token bot Telegram trong đường dẫn, không để lộ vào log', () => {
    const endpoint = normalizeEndpoint('https://api.telegram.org/bot123456:AAE-secret_Token/sendMessage');
    expect(endpoint).toBe('/bot:token/sendMessage');
    expect(endpoint).not.toContain('secret');
  });
});
