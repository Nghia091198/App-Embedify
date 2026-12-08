import { FEEDBACK_STATUS_LABEL } from '@/client/content/feedbackStatus';
import { cn } from '@/client/lib/cn';
import { FeedbackStatus } from '@/shared/constants/opsHub';
import type { SupportFeedbackView } from '@/shared/types/support';

const STATUS_TONE: Record<FeedbackStatus, string> = {
  [FeedbackStatus.WaitingReply]: 'bg-tone-amber-bg text-on-surface',
  [FeedbackStatus.InProgress]: 'bg-tone-blue-bg text-tone-blue-fg',
  [FeedbackStatus.AwaitingShopConfirm]: 'bg-tone-green-bg text-tone-green-fg',
  [FeedbackStatus.Confirmed]: 'bg-subtle text-on-surface-variant',
};

interface FeedbackStatusBarProps {
  feedback: SupportFeedbackView;
  confirming: boolean;
  onConfirm: (resolved: boolean) => void;
}

export function FeedbackStatusBar({ feedback, confirming, onConfirm }: FeedbackStatusBarProps) {
  const awaitingShop = feedback.status === FeedbackStatus.AwaitingShopConfirm;
  return (
    <section aria-label="Trạng thái góp ý" className="flex flex-col gap-2 border-b border-outline-variant bg-surface px-4 py-2.5">
      <div className="flex items-center gap-2 text-xs">
        <span className="min-w-0 flex-1 truncate text-on-surface-variant" title={feedback.title}>
          Góp ý: <span className="font-medium text-on-surface">{feedback.title}</span>
        </span>
        <span data-feedback-status={feedback.status} className={cn('shrink-0 rounded-full px-2 py-0.5 font-medium', STATUS_TONE[feedback.status])}>
          {FEEDBACK_STATUS_LABEL[feedback.status]}
        </span>
      </div>
      {awaitingShop ? (
        <div className="flex flex-col gap-2 rounded-lg bg-tone-green-bg px-3 py-2">
          <p className="text-xs text-on-surface">Đội hỗ trợ đã xử lý xong. Bạn kiểm tra giúp và xác nhận nhé.</p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={confirming}
              onClick={() => onConfirm(true)}
              className="inline-flex h-8 items-center rounded-full bg-primary px-3 text-xs font-medium text-on-primary hover:opacity-90 disabled:opacity-50"
            >
              Đã ổn
            </button>
            <button
              type="button"
              disabled={confirming}
              onClick={() => onConfirm(false)}
              className="inline-flex h-8 items-center rounded-full border border-outline-variant bg-surface px-3 text-xs font-medium text-on-surface hover:bg-hover disabled:opacity-50"
            >
              Vẫn còn lỗi
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
