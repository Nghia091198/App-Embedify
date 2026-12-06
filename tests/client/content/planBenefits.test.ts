import { describe, expect, it } from 'vitest';
import { buildPlanBenefits, daysLabel } from '@/client/content/planBenefits';
import { PLAN_LIMITS } from '@/shared/constants/plans';

describe('daysLabel', () => {
  it('số ngày chẵn tháng từ 60 ngày trở lên → tháng, còn lại → ngày', () => {
    expect(daysLabel(180)).toBe('6 tháng');
    expect(daysLabel(60)).toBe('2 tháng');
    expect(daysLabel(30)).toBe('30 ngày');
    expect(daysLabel(7)).toBe('7 ngày');
    expect(daysLabel(45)).toBe('45 ngày');
  });
});

describe('buildPlanBenefits', () => {
  it('gọn 6–8 dòng và lấy số từ PLAN_LIMITS', () => {
    const benefits = buildPlanBenefits();
    expect(benefits.length).toBeGreaterThanOrEqual(6);
    expect(benefits.length).toBeLessThanOrEqual(8);
    expect(benefits[0]).toContain('Không giới hạn');
    expect(benefits[1]).toBe(`Tối đa ${PLAN_LIMITS.blocksPerContent} block mỗi nội dung, ${PLAN_LIMITS.productsPerBlock} sản phẩm mỗi block`);
    expect(benefits.some((line) => line.includes('6 tháng'))).toBe(true);
  });

  it('có giới hạn nội dung thì ghi số', () => {
    expect(buildPlanBenefits({ ...PLAN_LIMITS, contents: 30 })[0]).toContain('Tối đa 30');
  });

  it('không nhắc gói cũ', () => {
    for (const line of buildPlanBenefits()) expect(line).not.toMatch(/299|129k|Cửa hàng|Tăng trưởng|nâng cấp/);
  });
});
