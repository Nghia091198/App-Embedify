import { FeedbackStatus } from '@/shared/constants/opsHub';

export const FEEDBACK_STATUS_LABEL: Record<FeedbackStatus, string> = {
  [FeedbackStatus.WaitingReply]: 'Chờ trả lời',
  [FeedbackStatus.InProgress]: 'Đang sửa',
  [FeedbackStatus.AwaitingShopConfirm]: 'Chờ bạn xác nhận',
  [FeedbackStatus.Confirmed]: 'Đã xác nhận ổn',
};
