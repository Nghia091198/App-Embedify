import { PLAN_NAME, PLAN_PRICE_VND, PlanId, PlanStatus, TRIAL_DAYS } from '@/shared/constants/plans';
import type { AdminPlanResponse } from '@/shared/types/adminApi';

export const PRICE_FULL = `${PLAN_PRICE_VND.toLocaleString('vi-VN')}đ`;
export const REGISTER_LABEL = 'Đăng ký gói';
export const UPDATE_PAYMENT_LABEL = 'Cập nhật thanh toán';

export const PlanBar = {
  None: 'none',
  PaymentFailed: 'payment_failed',
  Ended: 'ended',
  Ending: 'ending',
  Trial: 'trial',
} as const;

export type PlanBar = (typeof PlanBar)[keyof typeof PlanBar];

export const PlanBarTone = {
  Neutral: 'neutral',
  Warning: 'warning',
  Danger: 'danger',
} as const;

export type PlanBarTone = (typeof PlanBarTone)[keyof typeof PlanBarTone];

export interface PlanBarModel {
  kind: PlanBar;
  tone: PlanBarTone;
  icon: string;
  strong: string;
  rest: string;
  actionLabel: string | null;
  showPrice: boolean;
  progress: number | null;
  dismissible: boolean;
}

export function isPlanLocked(plan: AdminPlanResponse | null): boolean {
  return plan !== null && plan.enforced && !plan.can_edit;
}

export function planDisplayName(plan: PlanId | null): string {
  if (plan === null || plan === PlanId.Trial) return 'Bản dùng thử';
  return `Gói ${PLAN_NAME}`;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatDayMonth(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
}

export function formatFullDate(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function monthOf(iso: string | null, fallback: Date): number {
  const date = iso ? new Date(iso) : fallback;
  return (Number.isNaN(date.getTime()) ? fallback : date).getMonth() + 1;
}

export function selectPlanBar(plan: AdminPlanResponse | null): PlanBar {
  if (!plan || !plan.enforced) return PlanBar.None;
  switch (plan.status) {
    case PlanStatus.PaymentFailed:
      return PlanBar.PaymentFailed;
    case PlanStatus.TrialEnded:
    case PlanStatus.PlanEnded:
    case PlanStatus.Locked:
      return PlanBar.Ended;
    case PlanStatus.Trialing:
      return plan.trial_ending ? PlanBar.Ending : PlanBar.Trial;
    case PlanStatus.Active:
    case PlanStatus.Unlimited:
      return PlanBar.None;
    default: {
      const unhandled: never = plan.status;
      return unhandled;
    }
  }
}

export function trialElapsedRatio(plan: AdminPlanResponse): number {
  if (plan.days_left === null) return 1;
  return Math.min(1, Math.max(0, 1 - plan.days_left / TRIAL_DAYS));
}

export function planActionLabel(plan: AdminPlanResponse | null): string | null {
  if (!plan || !plan.enforced) return null;
  switch (plan.status) {
    case PlanStatus.Trialing:
    case PlanStatus.TrialEnded:
    case PlanStatus.PlanEnded:
      return REGISTER_LABEL;
    case PlanStatus.PaymentFailed:
      return UPDATE_PAYMENT_LABEL;
    case PlanStatus.Active:
    case PlanStatus.Unlimited:
    case PlanStatus.Locked:
      return null;
    default: {
      const unhandled: never = plan.status;
      return unhandled;
    }
  }
}

export function buildPlanBarModel(plan: AdminPlanResponse | null, now: Date = new Date()): PlanBarModel | null {
  const kind = selectPlanBar(plan);
  if (!plan || kind === PlanBar.None) return null;

  switch (kind) {
    case PlanBar.Trial:
      return {
        kind,
        tone: PlanBarTone.Neutral,
        icon: 'bolt',
        strong: `Dùng thử còn ${plan.days_left} ngày`,
        rest: ' · Đầy đủ tính năng, đăng ký gói để không bị gián đoạn khi hết hạn.',
        actionLabel: REGISTER_LABEL,
        showPrice: true,
        progress: trialElapsedRatio(plan),
        dismissible: true,
      };
    case PlanBar.Ending:
      return {
        kind,
        tone: PlanBarTone.Warning,
        icon: 'hourglass_empty',
        strong: `Còn ${plan.days_left} ngày dùng thử`,
        rest: ` · Từ ${formatDayMonth(plan.expires_at)} block vẫn hiển thị nhưng bạn không chỉnh sửa được.`,
        actionLabel: REGISTER_LABEL,
        showPrice: true,
        progress: trialElapsedRatio(plan),
        dismissible: false,
      };
    case PlanBar.Ended:
      if (plan.status === PlanStatus.Locked) {
        return {
          kind,
          tone: PlanBarTone.Danger,
          icon: 'lock',
          strong: 'Shop đang tạm khoá',
          rest: ' · Block vẫn đang hiển thị trên website. Liên hệ hỗ trợ để mở khoá chỉnh sửa.',
          actionLabel: null,
          showPrice: false,
          progress: null,
          dismissible: false,
        };
      }
      return {
        kind,
        tone: PlanBarTone.Danger,
        icon: 'lock',
        strong: plan.status === PlanStatus.TrialEnded ? 'Bản dùng thử đã kết thúc' : 'Gói đã kết thúc',
        rest: ' · Block vẫn đang hiển thị trên website. Đăng ký gói để tiếp tục chỉnh sửa.',
        actionLabel: REGISTER_LABEL,
        showPrice: true,
        progress: null,
        dismissible: false,
      };
    case PlanBar.PaymentFailed:
      return {
        kind,
        tone: PlanBarTone.Danger,
        icon: 'credit_card',
        strong: `Chưa thanh toán được kỳ tháng ${monthOf(plan.expires_at, now)}`,
        rest: ' · Block vẫn hiển thị. Cập nhật thanh toán trên Haravan để mở khoá chỉnh sửa.',
        actionLabel: UPDATE_PAYMENT_LABEL,
        showPrice: false,
        progress: null,
        dismissible: false,
      };
    default: {
      const unhandled: never = kind;
      return unhandled;
    }
  }
}
export const SidebarBadgeTone = {
  Trial: 'trial',
  Ending: 'ending',
  Ended: 'ended',
} as const;

export type SidebarBadgeTone = (typeof SidebarBadgeTone)[keyof typeof SidebarBadgeTone];

export interface SidebarBadge {
  label: string;
  tone: SidebarBadgeTone;
}

export function sidebarBadge(plan: AdminPlanResponse | null): SidebarBadge | null {
  if (!plan || !plan.enforced) return null;
  switch (plan.status) {
    case PlanStatus.Trialing:
      return { label: `${plan.days_left} ngày`, tone: plan.trial_ending ? SidebarBadgeTone.Ending : SidebarBadgeTone.Trial };
    case PlanStatus.TrialEnded:
    case PlanStatus.PlanEnded:
      return { label: 'Hết hạn', tone: SidebarBadgeTone.Ended };
    case PlanStatus.PaymentFailed:
      return { label: 'Lỗi', tone: SidebarBadgeTone.Ended };
    case PlanStatus.Locked:
      return { label: 'Khoá', tone: SidebarBadgeTone.Ended };
    case PlanStatus.Active:
    case PlanStatus.Unlimited:
      return null;
    default: {
      const unhandled: never = plan.status;
      return unhandled;
    }
  }
}

export function isFoxTheme(family: string | null | undefined): boolean {
  return (family ?? '').toLowerCase().includes('fox');
}
