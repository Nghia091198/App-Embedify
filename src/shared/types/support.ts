import type { SupportSender } from '../constants/support.js';

export interface SupportMessage {
  id: number;
  sender: SupportSender;
  body: string;
  created_at: string;
}

export interface SupportMessagesResponse {
  enabled: boolean;
  messages: SupportMessage[];
}

export interface SendSupportMessageResponse {
  message: SupportMessage;
}
