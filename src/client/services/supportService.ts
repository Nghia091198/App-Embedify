import { api } from '@/client/lib/apiClient';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import type { ConfirmFeedbackResponse, SendSupportMessageResponse, SupportMessagesResponse } from '@/shared/types/support';

export function getSupportMessages(after?: number) {
  return api.get<SupportMessagesResponse>(ApiRoute.AdminSupportMessages, { query: { after }, cache: 'no-store' });
}

export function sendSupportMessage(body: string) {
  return api.post<SendSupportMessageResponse>(ApiRoute.AdminSupportMessages, { body });
}

export function confirmSupportFeedback(feedbackId: string, resolved: boolean) {
  return api.post<ConfirmFeedbackResponse>(ApiRoute.AdminSupportFeedbackConfirm, { feedback_id: feedbackId, resolved });
}
