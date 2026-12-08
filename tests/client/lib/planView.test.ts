import { describe, expect, it } from 'vitest';
import {
  buildPlanBarModel,
  formatDayMonth,
  formatFullDate,
  isFoxTheme,
  isPlanLocked,
  PlanBar,
  PlanBarTone,
  planActionLabel,
  planDisplayName,
  PRICE_FULL,
  REGISTER_LABEL,
  selectPlanBar,
  sidebarBadge,
  trialElapsedRatio,
  UPDATE_PAYMENT_LABEL,
} from '@/client/lib/planView';
import { PLAN_LIMITS, PlanId, PlanStatus } from '@/shared/constants/plans';
import type { AdminPlanResponse } from '@/shared/types/adminApi';

function plan(overrides: Partial<AdminPlanResponse> = {}): AdminPlanResponse {
  return {
    enforced: true,
    plan: PlanId.Trial,
    status: PlanStatus.Trialing,
    trial_started_at: '2026-01-01T00:00:00.000Z',
    expires_at: '2026-01-15T12:00:00.000Z',
    days_left: 9,
    trial_ending: false,
    can_edit: true,
    limits: PLAN_LIMITS,
    ...overrides,
  };
}

describe('giá và nhãn', () => {
  it('một giá 129.000đ / tháng', () => {
    expect(PRICE_FULL).toBe('129.000đ');
    expect(REGISTER_LABEL).toBe('Đăng ký gói');
    expect(UPDATE_PAYMENT_LABEL).toBe('Cập nhật thanh toán');
  });

  it('tên hiển thị của gói', () => {
    expect(planDisplayName(null)).toBe('Bản dùng thử');
    expect(planDisplayName(PlanId.Trial)).toBe('Bản dùng thử');
    expect(planDisplayName(PlanId.Paid)).toBe('Gói Embedify');
  });
});

describe('selectPlanBar', () => {
  it('không có gói hoặc không áp dụng giới hạn thì không có thanh', () => {
    expect(selectPlanBar(null)).toBe(PlanBar.None);
    expect(selectPlanBar(plan({ enforced: false }))).toBe(PlanBar.None);
  });

  it('đang dùng thử, sắp hết, hết dùng thử, gói kết thúc, lỗi thanh toán', () => {
    expect(selectPlanBar(plan())).toBe(PlanBar.Trial);
    expect(selectPlanBar(plan({ trial_ending: true, days_left: 2 }))).toBe(PlanBar.Ending);
    expect(selectPlanBar(plan({ status: PlanStatus.TrialEnded, can_edit: false }))).toBe(PlanBar.Ended);
    expect(selectPlanBar(plan({ status: PlanStatus.PlanEnded, can_edit: false }))).toBe(PlanBar.Ended);
    expect(selectPlanBar(plan({ status: PlanStatus.PaymentFailed, can_edit: false }))).toBe(PlanBar.PaymentFailed);
  });

  it('ưu tiên: thanh toán lỗi > hết hạn > sắp hết > đang dùng thử', () => {
    expect(selectPlanBar(plan({ status: PlanStatus.PaymentFailed, trial_ending: true }))).toBe(PlanBar.PaymentFailed);
    expect(selectPlanBar(plan({ status: PlanStatus.TrialEnded, trial_ending: true }))).toBe(PlanBar.Ended);
    expect(selectPlanBar(plan({ trial_ending: true }))).toBe(PlanBar.Ending);
  });

  it('gói trả phí đang chạy tốt hoặc không giới hạn thì không có thanh', () => {
    expect(selectPlanBar(plan({ plan: PlanId.Paid, status: PlanStatus.Active }))).toBe(PlanBar.None);
    expect(selectPlanBar(plan({ status: PlanStatus.Unlimited }))).toBe(PlanBar.None);
  });

  it('không còn trạng thái vượt giới hạn', () => {
    expect(Object.values(PlanBar)).not.toContain('over_limit');
  });
});

describe('buildPlanBarModel', () => {
  it('chỉ thanh dùng thử còn nhiều ngày thu gọn được', () => {
    expect(buildPlanBarModel(plan())?.dismissible).toBe(true);
    expect(buildPlanBarModel(plan({ trial_ending: true }))?.dismissible).toBe(false);
    expect(buildPlanBarModel(plan({ status: PlanStatus.TrialEnded }))?.dismissible).toBe(false);
    expect(buildPlanBarModel(plan({ status: PlanStatus.PaymentFailed }))?.dismissible).toBe(false);
  });

  it('dùng thử: icon bolt, số ngày, vạch tiến độ, hiện giá, nút Đăng ký gói', () => {
    const model = buildPlanBarModel(plan());
    expect(model?.icon).toBe('bolt');
    expect(model?.strong).toBe('Dùng thử còn 9 ngày');
    expect(model?.rest).toContain('Đầy đủ tính năng');
    expect(model?.tone).toBe(PlanBarTone.Neutral);
    expect(model?.actionLabel).toBe('Đăng ký gói');
    expect(model?.showPrice).toBe(true);
    expect(model?.progress).toBeGreaterThan(0);
  });

  it('sắp hết: tông cảnh báo, báo ngày hết, có vạch tiến độ', () => {
    const model = buildPlanBarModel(plan({ trial_ending: true, days_left: 2, expires_at: '2026-01-15T12:00:00.000Z' }));
    expect(model?.tone).toBe(PlanBarTone.Warning);
    expect(model?.icon).toBe('hourglass_empty');
    expect(model?.strong).toBe('Còn 2 ngày dùng thử');
    expect(model?.rest).toContain('15/01');
    expect(model?.actionLabel).toBe('Đăng ký gói');
    expect(model?.progress).not.toBeNull();
  });

  it('hết dùng thử, gói kết thúc: tông đỏ, không có vạch tiến độ', () => {
    const ended = buildPlanBarModel(plan({ status: PlanStatus.TrialEnded }));
    expect(ended?.strong).toBe('Bản dùng thử đã kết thúc');
    expect(ended?.tone).toBe(PlanBarTone.Danger);
    expect(ended?.progress).toBeNull();
    expect(ended?.actionLabel).toBe('Đăng ký gói');
    const planEnded = buildPlanBarModel(plan({ plan: PlanId.Paid, status: PlanStatus.PlanEnded }));
    expect(planEnded?.strong).toBe('Gói đã kết thúc');
  });

  it('thanh toán lỗi: nêu tháng, nút Cập nhật thanh toán, không hiện giá', () => {
    const failed = buildPlanBarModel(
      plan({ plan: PlanId.Paid, status: PlanStatus.PaymentFailed, expires_at: '2026-03-10T00:00:00.000Z' }),
      new Date('2026-03-20T00:00:00.000Z'),
    );
    expect(failed?.strong).toContain('tháng 3');
    expect(failed?.actionLabel).toBe('Cập nhật thanh toán');
    expect(failed?.showPrice).toBe(false);
  });

  it('không nhắc tên gói cũ hay giá cũ', () => {
    const texts = [
      buildPlanBarModel(plan()),
      buildPlanBarModel(plan({ trial_ending: true })),
      buildPlanBarModel(plan({ status: PlanStatus.TrialEnded })),
      buildPlanBarModel(plan({ status: PlanStatus.PaymentFailed })),
    ].map((model) => `${model?.strong}${model?.rest}${model?.actionLabel}`);
    for (const text of texts) expect(text).not.toMatch(/299|Cửa hàng|Tăng trưởng|nâng cấp|Lên gói|Chọn gói|Thanh toán 129k/);
  });

  it('trả null khi không có thanh', () => {
    expect(buildPlanBarModel(null)).toBeNull();
    expect(buildPlanBarModel(plan({ enforced: false }))).toBeNull();
  });
});

describe('planActionLabel và trialElapsedRatio', () => {
  it('nhãn nút theo trạng thái', () => {
    expect(planActionLabel(null)).toBeNull();
    expect(planActionLabel(plan({ enforced: false }))).toBeNull();
    expect(planActionLabel(plan())).toBe('Đăng ký gói');
    expect(planActionLabel(plan({ status: PlanStatus.TrialEnded }))).toBe('Đăng ký gói');
    expect(planActionLabel(plan({ status: PlanStatus.PlanEnded }))).toBe('Đăng ký gói');
    expect(planActionLabel(plan({ status: PlanStatus.PaymentFailed }))).toBe('Cập nhật thanh toán');
    expect(planActionLabel(plan({ plan: PlanId.Paid, status: PlanStatus.Active }))).toBeNull();
    expect(planActionLabel(plan({ status: PlanStatus.Unlimited }))).toBeNull();
  });

  it('tỉ lệ đã trôi qua nằm trong 0..1', () => {
    expect(trialElapsedRatio(plan({ days_left: null }))).toBe(1);
    expect(trialElapsedRatio(plan({ days_left: 0 }))).toBe(1);
    expect(trialElapsedRatio(plan({ days_left: 999 }))).toBe(0);
  });
});

describe('sidebarBadge', () => {
  it('không hiện khi không áp dụng giới hạn hoặc đang dùng gói trả phí', () => {
    expect(sidebarBadge(null)).toBeNull();
    expect(sidebarBadge(plan({ enforced: false }))).toBeNull();
    expect(sidebarBadge(plan({ plan: PlanId.Paid, status: PlanStatus.Active }))).toBeNull();
  });

  it('nhãn số ngày, hết hạn, lỗi', () => {
    expect(sidebarBadge(plan())?.label).toBe('9 ngày');
    expect(sidebarBadge(plan({ status: PlanStatus.TrialEnded }))?.label).toBe('Hết hạn');
    expect(sidebarBadge(plan({ status: PlanStatus.PaymentFailed }))?.label).toBe('Lỗi');
  });
});

describe('isPlanLocked và tiện ích', () => {
  it('chỉ khoá khi áp dụng giới hạn và không được sửa', () => {
    expect(isPlanLocked(null)).toBe(false);
    expect(isPlanLocked(plan({ enforced: false, can_edit: false }))).toBe(false);
    expect(isPlanLocked(plan({ can_edit: true }))).toBe(false);
    expect(isPlanLocked(plan({ can_edit: false }))).toBe(true);
  });

  it('định dạng ngày; giá trị rỗng hoặc sai thì trả chuỗi rỗng', () => {
    expect(formatDayMonth('2026-01-15T12:00:00.000Z')).toBe('15/01');
    expect(formatFullDate('2026-01-15T12:00:00.000Z')).toBe('15/01/2026');
    expect(formatDayMonth(null)).toBe('');
    expect(formatFullDate('không phải ngày')).toBe('');
  });

  it('nhận diện theme FOX', () => {
    expect(isFoxTheme('FOX')).toBe(true);
    expect(isFoxTheme('fox-fashion')).toBe(true);
    expect(isFoxTheme('Dawn')).toBe(false);
    expect(isFoxTheme(null)).toBe(false);
  });
});

describe('shop bị khoá từ Ops Hub', () => {
  const locked = plan({ plan: null, status: PlanStatus.Locked, can_edit: false, expires_at: null, days_left: null, trial_started_at: null });

  it('thanh trên cùng báo đang tạm khoá, không có nút đăng ký và không hiện giá', () => {
    expect(selectPlanBar(locked)).toBe(PlanBar.Ended);
    expect(buildPlanBarModel(locked)).toMatchObject({ strong: 'Shop đang tạm khoá', actionLabel: null, showPrice: false, dismissible: false });
    expect(planActionLabel(locked)).toBeNull();
  });

  it('khoá chỉnh sửa và nhãn menu là "Khoá"', () => {
    expect(isPlanLocked(locked)).toBe(true);
    expect(sidebarBadge(locked)).toMatchObject({ label: 'Khoá' });
  });
});
