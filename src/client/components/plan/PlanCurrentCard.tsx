import { RegisterPlanLink } from '@/client/components/plan/RegisterPlanLink';
import { ThemeSyncPolicy } from '@/client/components/plan/ThemeSyncPolicy';
import { Icon } from '@/client/components/ui/Icon';
import { buildPlanBenefits } from '@/client/content/planBenefits';
import { formatFullDate, planActionLabel, planDisplayName, PRICE_FULL } from '@/client/lib/planView';
import { PlanStatus } from '@/shared/constants/plans';
import type { AdminPlanResponse } from '@/shared/types/adminApi';

interface PlanStateText {
  label: string;
  note: string;
}

function planStateText(plan: AdminPlanResponse): PlanStateText {
  const date = formatFullDate(plan.expires_at);
  switch (plan.status) {
    case PlanStatus.Trialing:
      return { label: 'Đang dùng thử', note: `Còn ${plan.days_left} ngày · hết hạn ${date}` };
    case PlanStatus.TrialEnded:
      return { label: 'Dùng thử đã kết thúc', note: `Đã hết hạn ${date} · đang khoá chỉnh sửa` };
    case PlanStatus.Active:
      return { label: 'Đang trả phí', note: date ? `Gia hạn ${date}` : 'Đang hoạt động' };
    case PlanStatus.PlanEnded:
      return { label: 'Gói đã kết thúc', note: 'Đang khoá chỉnh sửa · block vẫn hiển thị' };
    case PlanStatus.PaymentFailed:
      return { label: 'Thanh toán lỗi', note: 'Đang khoá chỉnh sửa · block vẫn hiển thị' };
    case PlanStatus.Locked:
      return { label: 'Đang tạm khoá', note: 'Đang khoá chỉnh sửa · liên hệ hỗ trợ để mở lại' };
    case PlanStatus.Unlimited:
      return { label: 'Không giới hạn', note: 'Đang hoạt động' };
    default: {
      const unhandled: never = plan.status;
      return unhandled;
    }
  }
}

interface PlanCurrentCardProps {
  plan: AdminPlanResponse;
}

export function PlanCurrentCard({ plan }: PlanCurrentCardProps) {
  const state = planStateText(plan);
  const actionLabel = planActionLabel(plan);
  return (
    <section
      aria-label="Gói của bạn"
      className="flex flex-col gap-5 rounded-xl border border-outline-variant bg-surface p-5 shadow-card"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tone-brand-bg text-tone-brand-fg">
          <Icon name="workspace_premium" filled className="text-[22px]" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">Gói của bạn</p>
          <p className="truncate text-lg font-bold text-on-surface">{planDisplayName(plan.plan)}</p>
        </div>
        <div className="ml-auto text-right">
          <p className="text-sm font-bold text-on-surface">{state.label}</p>
          <p className="text-sm text-on-surface-variant">{state.note}</p>
        </div>
      </div>

      <p className="text-on-surface">
        <span className="text-3xl font-bold">{PRICE_FULL}</span>
        <span className="text-sm text-on-surface-variant"> / tháng</span>
      </p>

      <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {buildPlanBenefits().map((benefit) => (
          <li key={benefit} className="flex items-start gap-2 text-sm text-on-surface">
            <Icon name="check" className="mt-0.5 text-[18px]" />
            <span>{benefit}</span>
          </li>
        ))}
      </ul>

      <ThemeSyncPolicy />

      {actionLabel ? <RegisterPlanLink label={actionLabel} className="self-start" /> : null}
    </section>
  );
}
