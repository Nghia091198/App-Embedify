import { PLAN_LIMITS } from './plans.js';

/** Global constants — áp dụng cho mọi shop, không lưu trong DB */
export const WIDGET_DEFAULTS = {
  APP_NAME: 'Embedify',
  APP_VERSION: '1.0.0',
  APP_BUILD_DATE: '2026-05-15',
  APP_SUPPORT_EMAIL: 'foxecomsolutions@gmail.com',
  APP_SUPPORT_URL: 'https://zalo.me/0344107190',

  /** Số block tối đa mỗi nội dung */
  MAX_BLOCKS_PER_CONTENT: PLAN_LIMITS.blocksPerContent,
  /** Số sản phẩm tối đa mỗi block */
  MAX_PRODUCTS_PER_BLOCK: PLAN_LIMITS.productsPerBlock,
  /** Hiển thị sản phẩm ẩn trong danh sách chọn */
  SHOW_HIDDEN_PRODUCTS: false,
} as const;
