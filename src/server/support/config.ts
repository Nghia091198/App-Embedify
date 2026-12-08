const ENV = {
  BotToken: 'TELEGRAM_BOT_TOKEN',
  ChatId: 'TELEGRAM_CHAT_ID',
  WebhookSecret: 'TELEGRAM_WEBHOOK_SECRET',
} as const;

export interface SupportChatConfig {
  enabled: boolean;
  botToken: string;
  chatId: string;
  webhookSecret: string;
}

function read(key: string): string {
  return (process.env[key] ?? '').trim();
}

/** Thiếu một trong ba biến thì tắt chat hỗ trợ: app ẩn khung chat, webhook từ chối. */
export function getSupportChatConfig(): SupportChatConfig {
  const botToken = read(ENV.BotToken);
  const chatId = read(ENV.ChatId);
  const webhookSecret = read(ENV.WebhookSecret);
  return { enabled: Boolean(botToken && chatId && webhookSecret), botToken, chatId, webhookSecret };
}

/** Tên biến còn thiếu (chỉ tên, không bao giờ trả giá trị) để báo lúc khởi động. */
export function missingSupportChatEnv(): string[] {
  return Object.values(ENV).filter((key) => read(key) === '');
}
