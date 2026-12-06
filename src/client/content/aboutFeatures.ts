import { IconTone } from '@/client/components/ui/iconTones';
import type { AboutFeature } from '@/client/types/content';

export const ABOUT_FEATURES: readonly AboutFeature[] = [
  {
    icon: 'layers',
    tone: IconTone.Blue,
    title: 'Block sản phẩm trong nội dung',
    description: 'Chèn vào bài viết, trang, mô tả sản phẩm; đặt đúng vị trí bằng kéo thả.',
  },
  {
    icon: 'auto_awesome',
    tone: IconTone.Gold,
    title: 'Gợi ý sản phẩm theo bài',
    description: 'Đọc nội dung bài và đề xuất sản phẩm phù hợp để gắn nhanh.',
  },
  {
    icon: 'shopping_cart',
    tone: IconTone.Green,
    title: 'Thêm giỏ ngay trong bài',
    description: 'Xem nhanh, chọn phân loại, thêm giỏ hoặc mua ngay mà không rời bài viết.',
  },
  {
    icon: 'ads_click',
    tone: IconTone.Plum,
    title: 'Báo cáo bấm và thêm giỏ',
    description: 'Biết bài nào, block nào, sản phẩm nào mang khách vào giỏ — theo từng giờ.',
  },
  {
    icon: 'palette',
    tone: IconTone.Teal,
    title: 'Theo nhận diện cửa hàng',
    description: 'Màu, font, nút liên hệ Zalo / Messenger / Gọi điện, CSS tuỳ chỉnh.',
  },
  {
    icon: 'sync',
    tone: IconTone.Gold,
    highlight: true,
    title: 'Đồng bộ loop với theme',
    description: 'Dùng chính thẻ sản phẩm của theme; tự động với FOX, theme khác được cài sau khi đăng ký gói.',
  },
];
