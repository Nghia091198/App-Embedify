import { describe, expect, it } from 'vitest';
import { checkPlanForSave } from '@/server/billing/planGuard';

describe('checkPlanForSave: chỉ kiểm khoá chỉnh sửa', () => {
  it('được chỉnh sửa → cho phép', () => {
    expect(checkPlanForSave({ canEdit: true })).toBeNull();
  });

  it('bị khoá (hết dùng thử / gói kết thúc / thanh toán lỗi) → plan_locked', () => {
    expect(checkPlanForSave({ canEdit: false })).toBe('plan_locked');
  });
});
