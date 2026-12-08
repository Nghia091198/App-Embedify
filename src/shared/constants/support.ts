export const SupportSender = {
  Merchant: 'merchant',
  Support: 'support',
} as const;

export type SupportSender = (typeof SupportSender)[keyof typeof SupportSender];

/** Khớp ràng buộc CHECK của bảng support_messages. */
export const SUPPORT_MESSAGE_MAX_LENGTH = 2000;
export const SUPPORT_MESSAGES_LIMIT = 100;
export const SUPPORT_SEND_RATE_LIMIT = 20;
export const SUPPORT_SEND_RATE_WINDOW_MS = 60_000;
export const SUPPORT_POLL_OPEN_MS = 5_000;
export const SUPPORT_POLL_CLOSED_MS = 60_000;
