import type { FeedbackStatus } from '../constants/opsHub.js';
import type { SupportSender } from '../constants/support.js';

export interface SupportMessage {
  id: number;
  sender: SupportSender;
  body: string;
  created_at: string;
}

export interface SupportFeedbackView {
  id: string;
  title: string;
  status: FeedbackStatus;
}

export interface SupportMessagesResponse {
  enabled: boolean;
  messages: SupportMessage[];
  feedback: SupportFeedbackView | null;
}

export interface ConfirmFeedbackResponse {
  feedback: SupportFeedbackView;
}

export interface SendSupportMessageResponse {
  message: SupportMessage;
}
