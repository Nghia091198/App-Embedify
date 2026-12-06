import { PLAN_LIMITS } from '@/shared/constants/plans';
import type { PlanLimits } from '@/shared/types/plan';

const DAYS_PER_MONTH = 30;

export const THEME_SYNC_POLICY = 'Hỗ trợ đồng bộ item sản phẩm với giao diện hiện tại Anh/Chị đang dùng';
export const THEME_SYNC_NOTE = 'Đang dùng theme khác? Sau khi đăng ký gói, nhắn hỗ trợ để đội ngũ cài đồng bộ loop cho website của bạn.';

export function daysLabel(days: number): string {
  return days % DAYS_PER_MONTH === 0 && days >= DAYS_PER_MONTH * 2 ? `${days / DAYS_PER_MONTH} tháng` : `${days} ngày`;
}

export function buildPlanBenefits(limits: PlanLimits = PLAN_LIMITS): string[] {
  const contents = limits.contents === null ? 'Không giới hạn' : `Tối đa ${limits.contents}`;
  return [
    `${contents} nội dung gắn block: bài viết, trang, mô tả sản phẩm`,
    `Tối đa ${limits.blocksPerContent} block mỗi nội dung, ${limits.productsPerBlock} sản phẩm mỗi block`,
    'Lưới hoặc trượt, kéo thả vị trí, xem nhanh, thêm giỏ ngay từ block',
    'Gợi ý sản phẩm theo nội dung bài viết',
    'Tuỳ chỉnh màu, font, nút liên hệ và CSS',
    `Số liệu lượt bấm và thêm vào giỏ, xem lại ${daysLabel(limits.analyticsDays)}`,
    'Xếp hạng nội dung hiệu quả và xuất báo cáo CSV',
    `Lịch sử chỉnh sửa ${daysLabel(limits.historyDays)}, hỗ trợ qua chat`,
  ];
}
