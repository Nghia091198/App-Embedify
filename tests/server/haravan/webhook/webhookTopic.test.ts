import { describe, expect, it } from 'vitest';
import { normalizeHaravanTopicHeader, resolveWebhookTopic } from '@/server/haravan/webhook/webhookTopic.js';

describe('webhookTopic', () => {
  it('chuẩn hóa khoảng trắng Haravan', () => {
    expect(normalizeHaravanTopicHeader('app / uninstalled')).toBe('app/uninstalled');
    expect(normalizeHaravanTopicHeader('user / update')).toBe('user/update');
  });

  it('alias topic test Partners', () => {
    expect(resolveWebhookTopic('webhook_app_uninstalled')).toBe('app/uninstalled');
    expect(resolveWebhookTopic('app_uninstalled')).toBe('app/uninstalled');
    expect(resolveWebhookTopic('app / uninstalled')).toBe('app/uninstalled');
  });

  it('products topics', () => {
    expect(resolveWebhookTopic('products / update')).toBe('products/update');
    expect(resolveWebhookTopic('products / deleted')).toBe('products/deleted');
    expect(resolveWebhookTopic('products_deleted')).toBe('products/deleted');
    expect(resolveWebhookTopic('products-update')).toBe('products/update');
  });
});
