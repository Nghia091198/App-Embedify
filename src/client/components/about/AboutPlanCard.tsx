import { RegisterPlanLink } from '@/client/components/plan/RegisterPlanLink';
import { formatFullDate, planActionLabel, PRICE_FULL } from '@/client/lib/planView';
import { PLAN_NAME, PlanStatus } from '@/shared/constants/plans';
import type { AdminPlanResponse } from '@/shared/types/adminApi';

function planSummary(plan: AdminPlanResponse): string {
  switch (plan.status) {
    case PlanStatus.Trialing:
      return `Dùng thử · còn ${plan.days_left} ngày · đầy đủ tính năng`;
    case PlanStatus.TrialEnded:
      return 'Dùng thử đã kết thúc · đang khoá chỉnh sửa';
    case PlanStatus.Active: {
      const date = formatFullDate(plan.expires_at);
      return date ? `Đang dùng gói ${PLAN_NAME} · gia hạn ${date}` : `Đang dùng gói ${PLAN_NAME}`;
    }
    case PlanStatus.PlanEnded:
      return 'Gói đã kết thúc · đang khoá chỉnh sửa';
    case PlanStatus.PaymentFailed:
      return 'Thanh toán lỗi · đang khoá chỉnh sửa';
    case PlanStatus.Locked:
      return 'Shop đang tạm khoá · liên hệ hỗ trợ để mở lại';
    case PlanStatus.Unlimited:
      return 'Không giới hạn';
    default: {
      const unhandled: never = plan.status;
      return unhandled;
    }
  }
}

interface AboutPlanCardProps {
  plan: AdminPlanResponse;
}

export function AboutPlanCard({ plan }: AboutPlanCardProps) {
  const actionLabel = planActionLabel(plan);
  return (
    <section aria-label="Gói của bạn" className="flex flex-col gap-2 rounded-xl border border-outline-variant bg-surface p-5 shadow-card">
      <h3 className="text-lg font-medium text-on-surface">Gói của bạn</h3>
      <p className="text-sm text-on-surface-variant">{planSummary(plan)}</p>
      <p className="text-sm text-on-surface">
        {plan.status === PlanStatus.Trialing ? 'Sau đó ' : ''}
        <strong className="font-bold">{PRICE_FULL}/tháng</strong>, một gói duy nhất
      </p>
      {actionLabel ? <RegisterPlanLink label={actionLabel} className="mt-2 self-start" /> : null}
    </section>
  );
}
