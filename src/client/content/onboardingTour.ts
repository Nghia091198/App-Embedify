import { AppRoute, contentListPath, DEFAULT_CONTENT_TYPE, settingsPath, SettingsSection } from '@/client/app/routes';

export const TourTarget = {
  NavContent: 'nav-content',
  ContentOpen: 'content-open',
  AddBlock: 'add-block',
  BlockProducts: 'block-products',
  Save: 'save',
  ViewLive: 'view-live',

  DashRange: 'dash-range',
  DashAddBlock: 'dash-add-block',
  DashReport: 'dash-report',
  DashAttention: 'dash-attention',
  DashRecent: 'dash-recent',

  EventsExport: 'events-export',
  EventsFilters: 'events-filters',
  EventsStats: 'events-stats',
  EventsList: 'events-list',

  ContentTypes: 'content-types',
  ContentFilters: 'content-filters',
  ContentPaging: 'content-paging',

  HistoryExpand: 'history-expand',
  HistoryFilters: 'history-filters',
  HistoryTimeline: 'history-timeline',

  SettingsTabs: 'settings-tabs',
  SettingsColor: 'settings-color',
  SettingsDisplay: 'settings-display',
  SettingsCommerce: 'settings-commerce',
  SettingsSave: 'settings-save',
  ThemeSync: 'theme-sync',
  CartBadge: 'cart-badge',

  FoxPolicy: 'fox-policy',
  FoxThemeCard: 'fox-theme-card',
  FoxPrice: 'fox-price',
} as const;

export type TourTarget = (typeof TourTarget)[keyof typeof TourTarget];

export const TourAdvance = {
  /** Sang bước sau khi người dùng bấm vào phần tử được làm nổi. */
  Click: 'click',
  /** Sang bước sau khi người dùng đã tới đúng trang. */
  Route: 'route',
  /** Người dùng tự bấm nút Tiếp. */
  Next: 'next',
} as const;

export type TourAdvance = (typeof TourAdvance)[keyof typeof TourAdvance];

export const TourPage = {
  ContentList: 'content-list',
  ContentEditor: 'content-editor',
} as const;

export type TourPage = (typeof TourPage)[keyof typeof TourPage];

export interface TourStep {
  target: TourTarget;
  title: string;
  body: string;
  advance: TourAdvance;
  /** Bước Route: sang bước sau khi người dùng đang ở trang này. */
  reaches?: TourPage;
  /** Không thấy phần tử cần làm nổi thì cần ở trang này; có nút đưa tới trang. */
  page?: TourPage;
}

export const TourId = {
  FirstBlock: 'first-block',
  Dashboard: 'dashboard',
  Content: 'content',
  Events: 'events',
  History: 'history',
  Appearance: 'appearance',
  ThemeCart: 'theme-cart',
  FoxTheme: 'fox-theme',
} as const;

export type TourId = (typeof TourId)[keyof typeof TourId];

export interface TourDefinition {
  id: TourId;
  title: string;
  description: string;
  icon: string;
  startPath?: string;
  steps: readonly TourStep[];
}

const next = (target: TourTarget, title: string, body: string): TourStep => ({ target, title, body, advance: TourAdvance.Next });

const FIRST_BLOCK_STEPS: readonly TourStep[] = [
  {
    target: TourTarget.NavContent,
    title: 'Mở danh sách nội dung',
    body: 'Mọi bài viết, trang và sản phẩm của shop nằm ở đây. Bấm vào “Thiết lập nội dung” để bắt đầu.',
    advance: TourAdvance.Route,
    reaches: TourPage.ContentList,
  },
  {
    target: TourTarget.ContentOpen,
    title: 'Chọn nội dung muốn gắn sản phẩm',
    body: 'Chọn tab Bài viết, Trang hoặc Sản phẩm, rồi bấm “+ Gắn block” ở nội dung bạn muốn bán kèm sản phẩm.',
    advance: TourAdvance.Route,
    reaches: TourPage.ContentEditor,
    page: TourPage.ContentList,
  },
  {
    target: TourTarget.AddBlock,
    title: 'Thêm block sản phẩm',
    body: 'Mỗi block là một khối sản phẩm chèn vào nội dung. Bấm “Thêm block” để tạo block đầu tiên.',
    advance: TourAdvance.Click,
    page: TourPage.ContentEditor,
  },
  {
    target: TourTarget.BlockProducts,
    title: 'Chọn sản phẩm cho block',
    body: 'Bấm “Thêm” ở các sản phẩm được gợi ý theo nội dung, hoặc tìm sản phẩm khác. Có thể kéo để sắp xếp và đổi vị trí block trong bài ở khung xem trước. Xong thì bấm Tiếp.',
    advance: TourAdvance.Next,
    page: TourPage.ContentEditor,
  },
  {
    target: TourTarget.Save,
    title: 'Lưu & xuất bản',
    body: 'Bấm “Lưu & xuất bản” để block hiện trên website của bạn.',
    advance: TourAdvance.Click,
    page: TourPage.ContentEditor,
  },
  {
    target: TourTarget.ViewLive,
    title: 'Xem kết quả trên website',
    body: 'Bấm “Xem trên website” để xem block ngay trong bài. Khách bấm xem và thêm giỏ sẽ được ghi vào báo cáo ở trang Tổng quan.',
    advance: TourAdvance.Next,
    page: TourPage.ContentEditor,
  },
];

export const FIRST_BLOCK_TOUR = FIRST_BLOCK_STEPS;

export const TOURS: readonly TourDefinition[] = [
  {
    id: TourId.FirstBlock,
    title: 'Gắn block đầu tiên',
    description: 'Từ chọn nội dung, thêm sản phẩm đến lưu và xem trên website.',
    icon: 'rocket_launch',
    steps: FIRST_BLOCK_STEPS,
  },
  {
    id: TourId.Dashboard,
    title: 'Tổng quan',
    description: 'Đọc báo cáo lượt bấm, thêm giỏ và các việc cần xử lý.',
    icon: 'dashboard',
    startPath: AppRoute.Dashboard,
    steps: [
      next(TourTarget.DashRange, 'Chọn khoảng thời gian', 'Đổi giữa hôm nay, 7 ngày, 30 ngày và 6 tháng. Mọi số liệu bên dưới tính theo khoảng này.'),
      next(TourTarget.DashReport, 'Báo cáo block', 'Lượt bấm xem sản phẩm, thêm giỏ trực tiếp từ block và thêm giỏ sau khi bấm. Biểu đồ và danh sách sự kiện gần nhất ở ngay dưới.'),
      next(TourTarget.DashAttention, 'Việc cần xử lý', 'Nội dung có sản phẩm hết hàng trong block hiện ở đây để bạn thay sản phẩm, kèm lối tắt các thao tác hay dùng.'),
      next(TourTarget.DashRecent, 'Hoạt động gần đây', 'Những thay đổi block mới nhất. Xem đầy đủ ở trang Lịch sử.'),
      next(TourTarget.DashAddBlock, 'Gắn block mới', 'Bấm đây để chọn nội dung và gắn thêm block sản phẩm.'),
    ],
  },
  {
    id: TourId.Content,
    title: 'Thiết lập nội dung',
    description: 'Tìm bài viết, trang, sản phẩm và mở trình soạn block.',
    icon: 'article',
    startPath: contentListPath(DEFAULT_CONTENT_TYPE),
    steps: [
      next(TourTarget.ContentTypes, 'Loại nội dung', 'Chuyển giữa Bài viết, Trang và Sản phẩm. Con số cho biết tổng nội dung mỗi loại.'),
      next(TourTarget.ContentFilters, 'Tìm và lọc', 'Tìm theo tên, hoặc lọc nội dung đã có block / chưa có block.'),
      next(TourTarget.ContentOpen, 'Gắn hoặc sửa block', '“+ Gắn block” để thêm sản phẩm vào nội dung, “Chỉnh sửa” với nội dung đã có block.'),
      next(TourTarget.ContentPaging, 'Phân trang', 'Chuyển trang và đổi số dòng mỗi trang.'),
    ],
  },
  {
    id: TourId.Events,
    title: 'Sự kiện ghi nhận',
    description: 'Lọc từng lượt bấm, thêm giỏ và xuất ra file CSV.',
    icon: 'ads_click',
    startPath: AppRoute.DashboardEvents,
    steps: [
      next(TourTarget.EventsFilters, 'Lọc sự kiện', 'Lọc theo thời gian, loại sự kiện, nội dung hoặc tên sản phẩm.'),
      next(TourTarget.EventsStats, 'Tổng theo bộ lọc', 'Số sự kiện, lượt bấm và lượt thêm giỏ khớp với bộ lọc đang chọn.'),
      next(TourTarget.EventsList, 'Danh sách sự kiện', 'Mỗi dòng là một lượt bấm hoặc thêm giỏ, giờ theo múi giờ shop. Bấm tên sản phẩm hay nội dung để mở block.'),
      next(TourTarget.EventsExport, 'Xuất CSV', 'Tải danh sách đang lọc về để xem bằng Excel hoặc Google Sheets.'),
    ],
  },
  {
    id: TourId.History,
    title: 'Lịch sử',
    description: 'Xem ai đã thay đổi block nào, lúc nào.',
    icon: 'history',
    startPath: AppRoute.History,
    steps: [
      next(TourTarget.HistoryFilters, 'Lọc lịch sử', 'Lọc theo thời gian, loại nội dung hoặc người sửa.'),
      next(TourTarget.HistoryTimeline, 'Dòng thời gian', 'Thay đổi gom theo ngày và theo nội dung. Bấm để mở chi tiết từng lần sửa.'),
      next(TourTarget.HistoryExpand, 'Mở rộng / thu gọn', 'Mở hoặc thu gọn tất cả các ngày cùng lúc.'),
    ],
  },
  {
    id: TourId.Appearance,
    title: 'Cấu hình giao diện',
    description: 'Màu, thẻ sản phẩm và nút mua hàng của block trên website.',
    icon: 'palette',
    startPath: settingsPath(SettingsSection.Appearance),
    steps: [
      next(TourTarget.SettingsTabs, 'Các mục cấu hình', 'Giao diện, Theme & giỏ hàng và HTML / CSS cho người cần tuỳ biến sâu.'),
      next(TourTarget.SettingsColor, 'Màu chủ đạo', 'Màu nút, viền, giá và xem nhanh trên block. Chọn nhanh trong bảng màu có sẵn.'),
      next(TourTarget.SettingsDisplay, 'Thẻ sản phẩm', 'Bật tắt giá, xem nhanh và ảnh thumbnail trên từng thẻ sản phẩm.'),
      next(TourTarget.SettingsCommerce, 'Mua hàng', 'Hiện nút Mua hàng, hoặc nút Liên hệ dẫn tới Zalo / trang liên hệ của shop.'),
      next(TourTarget.SettingsSave, 'Lưu thiết lập', 'Đổi xong bấm “Lưu thiết lập”. Website cập nhật sau ít phút.'),
    ],
  },
  {
    id: TourId.ThemeCart,
    title: 'Theme & giỏ hàng',
    description: 'Nhận diện theme và cập nhật số trên giỏ hàng của theme.',
    icon: 'shopping_cart',
    startPath: settingsPath(SettingsSection.Theme),
    steps: [
      next(TourTarget.ThemeSync, 'Nhận diện theme', 'App kiểm tra theme của website. Theme FOX dùng chính thẻ sản phẩm của theme; theme khác dùng giao diện Embedify.'),
      next(TourTarget.CartBadge, 'Số lượng giỏ hàng', 'Điền class của ô số giỏ trên theme để số tăng ngay khi khách thêm giỏ từ block. Theme FOX tự làm, không cần điền.'),
    ],
  },
  {
    id: TourId.FoxTheme,
    title: 'FOX Theme',
    description: 'Theme tích hợp sẵn với Embedify và ưu đãi khi mua trực tiếp.',
    icon: 'style',
    startPath: AppRoute.FoxTheme,
    steps: [
      next(TourTarget.FoxPolicy, 'Đồng bộ giao diện', 'Đang dùng theme khác? Nhắn hỗ trợ để được đồng bộ thẻ sản phẩm với theme hiện tại.'),
      next(TourTarget.FoxThemeCard, 'Theme khuyên dùng', 'Xem giao diện máy tính và điện thoại, tính năng tích hợp và link tới theme trên Haravan.'),
      next(TourTarget.FoxPrice, 'Giá và ưu đãi', 'Mua trực tiếp và không cần xuất hoá đơn được giảm thêm. Bấm “Nhắn Zalo để mua”.'),
    ],
  },
];

export function tourById(id: TourId): TourDefinition | undefined {
  return TOURS.find((tour) => tour.id === id);
}
