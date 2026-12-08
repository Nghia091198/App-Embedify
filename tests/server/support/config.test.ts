import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSupportChatConfig, missingSupportChatEnv } from '@/server/support/config';

describe('cấu hình chat hỗ trợ', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('đủ 3 biến thì bật, cắt khoảng trắng thừa', () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', ' 123:abc ');
    vi.stubEnv('TELEGRAM_CHAT_ID', '42');
    vi.stubEnv('TELEGRAM_WEBHOOK_SECRET', 's');
    expect(getSupportChatConfig()).toEqual({ enabled: true, botToken: '123:abc', chatId: '42', webhookSecret: 's' });
    expect(missingSupportChatEnv()).toEqual([]);
  });

  it('thiếu biến nào thì tắt và báo đúng tên biến thiếu, không lộ giá trị', () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '123:secret-token');
    vi.stubEnv('TELEGRAM_CHAT_ID', '');
    vi.stubEnv('TELEGRAM_WEBHOOK_SECRET', '  ');
    expect(getSupportChatConfig().enabled).toBe(false);
    const missing = missingSupportChatEnv();
    expect(missing).toEqual(['TELEGRAM_CHAT_ID', 'TELEGRAM_WEBHOOK_SECRET']);
    expect(JSON.stringify(missing)).not.toContain('secret-token');
  });
});
