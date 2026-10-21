/** Haravan doc: topic dạng `user / update` — chuẩn hóa thành `user/update`. */
export function normalizeHaravanTopicHeader(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (!s) return 'unknown';
  return s
    .split(/[\s/]+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .join('/');
}

const TOPIC_ALIASES: Record<string, string> = {
  app_uninstalled: 'app/uninstalled',
  'webhook/app/uninstalled': 'app/uninstalled',
  webhook_app_uninstalled: 'app/uninstalled',
  'products-update': 'products/update',
  products_update: 'products/update',
  'products-deleted': 'products/deleted',
  products_deleted: 'products/deleted',
  app_subscriptions_update: 'app_subscriptions/update',
  'app-subscriptions-update': 'app_subscriptions/update',
};

/** Map topic test Partners / biến thể underscore → topic trong `registry`. */
export function resolveWebhookTopic(raw: string): string {
  const normalized = normalizeHaravanTopicHeader(raw);
  return TOPIC_ALIASES[normalized] ?? normalized;
}
