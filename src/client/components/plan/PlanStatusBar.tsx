import { RegisterPlanLink } from '@/client/components/plan/RegisterPlanLink';
import { Icon } from '@/client/components/ui/Icon';
import { cn } from '@/client/lib/cn';
import { PlanBar, type PlanBarModel, PlanBarTone, PRICE_FULL } from '@/client/lib/planView';

interface BarStyle {
  bar: string;
  icon: string;
  strong: string;
  track: string;
  fill: string;
  text: string;
  price: string;
}

const BAR_STYLE: Readonly<Record<PlanBarTone, BarStyle>> = {
  [PlanBarTone.Neutral]: {
    bar: 'border-b border-sidebar-active bg-sidebar',
    icon: 'bg-accent text-sidebar',
    strong: 'text-accent',
    track: 'bg-sidebar-active',
    fill: 'bg-accent',
    text: 'text-on-sidebar-active',
    price: 'text-on-sidebar',
  },
  [PlanBarTone.Warning]: {
    bar: 'border-b border-sidebar-active border-l-4 border-l-sidebar-warning bg-sidebar',
    icon: 'bg-sidebar-warning text-sidebar',
    strong: 'text-sidebar-warning',
    track: 'bg-sidebar-active',
    fill: 'bg-sidebar-warning',
    text: 'text-on-sidebar-active',
    price: 'text-on-sidebar',
  },
  [PlanBarTone.Danger]: {
    bar: 'border-b border-danger/30 bg-tone-coral-bg',
    icon: 'bg-danger text-on-danger',
    strong: 'text-on-surface',
    track: 'bg-subtle',
    fill: 'bg-danger',
    text: 'text-on-surface',
    price: 'text-on-surface-variant',
  },
};

interface PlanStatusBarProps {
  model: PlanBarModel;
  onDismiss: () => void;
}

export function PlanStatusBar({ model, onDismiss }: PlanStatusBarProps) {
  const style = BAR_STYLE[model.tone];
  const percent = model.progress === null ? null : Math.round(model.progress * 100);
  return (
    <div
      role="status"
      data-plan-bar={model.kind}
      className={cn('flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3', style.bar)}
    >
      <span aria-hidden className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', style.icon)}>
        <Icon name={model.icon} filled className="text-[22px]" />
      </span>
      <div className="min-w-0 flex-1 basis-72">
        <p className={cn('text-sm', style.text)}>
          <strong className={cn('font-bold', style.strong)}>{model.strong}</strong>
          {model.rest}
        </p>
        {percent !== null ? (
          <div
            role="progressbar"
            aria-label="Thời gian dùng thử đã trôi qua"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className={cn('mt-1.5 h-1 w-full max-w-md overflow-hidden rounded-full', style.track)}
          >
            <div className={cn('h-full rounded-full', style.fill)} style={{ width: `${percent}%` }} />
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {model.showPrice ? (
          <p className={cn('text-base', style.price)}>
            <strong className={cn('text-xl font-bold', style.text)}>{PRICE_FULL}</strong> / tháng
          </p>
        ) : null}
        {model.actionLabel ? <RegisterPlanLink label={model.actionLabel} withArrow={model.kind !== PlanBar.PaymentFailed} /> : null}
        {model.dismissible ? (
          <button
            type="button"
            aria-label="Thu gọn thông báo"
            title="Thu gọn"
            onClick={onDismiss}
            className="inline-flex size-10 items-center justify-center rounded-full text-on-sidebar hover:bg-sidebar-active"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
