import type { RecommendedTheme } from '@/client/types/content';

export const DIRECT_PURCHASE_DISCOUNT_PERCENT = 15;

export const RECOMMENDED_THEMES: readonly RecommendedTheme[] = [
  {
    name: 'FOX Activewear',
    family: 'fox',
    url: 'https://themes.haravan.com/products/fox-activewear-thoi-trang-the-thao',
    preview: {
      desktop: 'https://cdn.hstatic.net/files/200001116561/file/fox-activewear-home-desktop_48b677160d32414b9bab130b2e610ca6.png',
      mobile: 'https://cdn.hstatic.net/files/200001116561/file/fox-activewear-home-mobile_f76fa08d8bfb426085e2dca5e7d041ac.png',
    },
    priceVnd: 2_900_000,
    description:
      'Theme thời trang thể thao cho Haravan, giao diện kính mờ hiện đại, tích hợp sẵn với Embedify: block dùng chính thẻ sản phẩm của theme, thêm giỏ mở giỏ nhanh của theme, khuyến mãi và quà tặng chạy như trang sản phẩm.',
    points: [
      'Đồng bộ loop tự động từ ngày đầu dùng thử',
      'Thêm giỏ dùng giỏ nhanh, khuyến mãi của theme',
      'Báo cáo thêm giỏ đầy đủ cả mua ngay',
    ],
  },
  {
    name: 'FOX Specialty',
    family: 'fox',
    url: 'https://themes.haravan.com/products/fox-specialty',
    preview: {
      desktop: 'https://cdn.hstatic.net/files/200001116561/file/fox-specialty-home-desktop_c10fbe900b8b43baadd21e320751bccd.png',
      mobile: 'https://cdn.hstatic.net/files/200001116561/file/fox-specialty-home-mobile_3b0896b0a8bb484caec5b5ba4440b2a7.png',
    },
    priceVnd: 2_900_000,
    description:
      'Theme đặc sản và quà tặng cao cấp cho Haravan: trà, cà phê, hạt, trái cây sấy, hộp quà biếu theo mùa. Tích hợp sẵn với Embedify: block dùng chính thẻ sản phẩm của theme, thêm giỏ mở giỏ nhanh của theme, khuyến mãi chạy như trang sản phẩm.',
    points: [
      'Đồng bộ loop tự động từ ngày đầu dùng thử',
      'Thêm giỏ dùng giỏ nhanh, khuyến mãi của theme',
      'Hợp bài viết gợi ý quà biếu, set quà Tết và Noel',
    ],
  },
];
