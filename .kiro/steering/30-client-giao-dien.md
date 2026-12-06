---
inclusion: fileMatch
fileMatchPattern: "src/client/**"
---

# Client và giao diện — BẮT BUỘC

## Gọi API

- Chỉ `services/*.ts` gọi `api` (`client/lib/apiClient.ts`). Path lấy từ `ApiRoute`, không viết chuỗi `/api/...`.
- Kiểu request / response lấy từ `shared/types/` (hoặc `import type` từ `shared/schemas/`). Không khai báo lại kiểu trong component.
- Hook quản lý tải dữ liệu, huỷ request cũ (`AbortController`) khi tham số đổi; component chỉ hiển thị.

## Route trang (đích đến — dùng React Router; cài package do người review làm)

| Route | Màn |
|---|---|
| `/` | chuyển tới `/dashboard` |
| `/dashboard` | Tổng quan |
| `/content/:type` `?q&status&page` | Danh sách (`:type` = articles · pages · products) |
| `/content/articles/:blogId/:articleId` `?block=` | Soạn block bài viết |
| `/content/pages/:pageId` `?block=` | Soạn block trang |
| `/content/products/:productId` `?block=` | Soạn block sản phẩm |
| `/history` `?type&user&range` | Lịch sử |
| `/settings/:tab` | Thiết lập (`appearance` · `product-card` · `contact` · `theme` · `advanced`) |
| `/about` | Về Embedify |

- Link Haravan gửi tới (HỢP ĐỒNG — giữ vĩnh viễn, chuyển hướng `replace` khi app tải):
  `/?product_id=X` → `/content/products/X` · `/?article_id=X&blog_id=Y` → `/content/articles/Y/X` · `/?page_id=X` → `/content/pages/X` · `/?view=history` → `/history` · `/?view=settings` → `/settings/appearance`.
- Giữ nguyên các tham số Haravan khác trên URL (`orgid`, `shop`…) khi chuyển hướng.
- Đường dẫn trang khai báo một nơi (hằng số + hàm dựng path); không viết chuỗi route rải rác.
- Trạng thái lọc / trang / tab nằm trên URL, không chỉ trong state.

## Hệ thiết kế — Material 3

Nguồn tham chiếu: `docs/design/embedify-material-prototype.html` (mở bằng trình duyệt). Giao diện mới phải khớp bố cục và màu của prototype; khác prototype → hỏi.

- Font **Roboto** (400 / 500 / 700). Icon **Material Symbols Rounded**. Không dùng ký tự Unicode (←, ▣, ▼…) làm icon.
- Màu: bảng **FOX Navy · nền trắng** (theo nhận diện theme FOX: navy `#1B2631`, vàng `#F2C94C`). Navy là màu chủ đạo; vàng CHỈ làm điểm nhấn nhỏ (vạch mục đang chọn, chữ / icon trên ô navy, thanh tiến độ thứ hai). Nền trang, thanh trên, ô tìm kiếm, tiêu đề bảng, vùng xem trước: TRẮNG — không dùng nền xám; tách khối bằng viền mảnh + bóng nhẹ.
  Ảnh tham chiếu: `docs/design/mau-navy-trang/` (6 màn).
- Chỉ dùng token, không viết mã màu trong component. Token chế độ sáng (chế độ tối: Kiro đề xuất trong kế hoạch, chờ duyệt):

| Token | Giá trị | Dùng cho |
|---|---|---|
| background | `#FFFFFF` | Nền trang, thanh trên, ô tìm kiếm, tiêu đề bảng, vùng xem trước |
| surface | `#FFFFFF` | Thẻ (kèm viền `outline-variant` + bóng `0 1px 2px rgba(27,38,49,.06), 0 4px 16px rgba(27,38,49,.06)`) |
| sidebar / on-sidebar | `#1B2631` / `#D3DCE6` | Sidebar navy; nhãn nhóm `#9FAFC2` |
| sidebar-active / on- | `#2B3A4A` / `#FFFFFF` | Mục đang chọn, kèm vạch trái 3px `#F2C94C` |
| primary / on-primary | `#1B2631` / `#FFFFFF` | Nút chính, tab đang chọn, chip lọc đang chọn, thanh tiến độ chính |
| accent | `#F2C94C` | Điểm nhấn (xem trên) — không dùng làm nền lớn |
| hover | `#F5F7FA` | Nền khi rê chuột, block đang chọn trong xem trước |
| subtle | `#EEF2F7` | Nền nhỏ: rãnh thanh tiến độ, chip "Chưa có block" — không dùng cho nền khối |
| on-surface / on-surface-variant | `#1B2631` / `#4A5568` | Chữ chính / chữ phụ |
| outline / outline-variant / line | `#8A94A6` / `#E4E8EE` / `#EEF1F5` | Viền ô nhập / viền thẻ / đường kẻ trong danh sách |

- Ô nền icon: component `IconBadge` (bo 12px, icon FILL), tông chọn theo Ý NGHĨA (khai báo một nơi, không chọn theo tên icon):

| Tông | Nền / icon | Ý nghĩa |
|---|---|---|
| blue | `#E3ECFF` / `#2350D6` | Bài viết, sửa / di chuyển |
| plum | `#F6E7F1` / `#8A3468` | Trang, giao diện |
| teal | `#DDF4F1` / `#0B7A6E` | Sản phẩm |
| gold | `#FFF3CF` / `#A26A00` | Thao tác, theme |
| amber | `#FFEFD6` / `#B25E00` | Cảnh báo, hết hàng |
| coral | `#FFE6E2` / `#C9352A` | Xoá, lỗi, nội dung đã xoá trên Haravan |
| green | `#DDF6E9` / `#0B7A4B` | Thêm mới |
| brand | `#1B2631` / `#F2C94C` | Hành động chính (gắn block, tạo block) |

  Token khai báo trong `tailwind.config.js` + biến CSS cho chế độ tối; component dùng class Tailwind theo token.
- Hình dạng: nút viên thuốc (bo 20px, cao 40px; filled navy cho hành động chính, outlined cho phụ, text cho nhẹ); thẻ bo 12px; chip bo 8px; ô nhập bo 4px viền outline; search bar bo 28px nền TRẮNG viền outline-variant; mục điều hướng đang chọn: nền sidebar-active + vạch vàng bên trái.
- Mẫu màn đã chốt:
  - Sidebar (drawer) trái: logo, bộ chọn shop, nhóm "Quản lý" (Tổng quan, Nội dung, Lịch sử), "Cấu hình" (Giao diện, Theme & giỏ hàng); thu gọn được thành cột icon 64px.
  - Thanh trên: nút thu gọn menu, breadcrumb, đổi sáng / tối, Hỗ trợ, shop.
  - Soạn block: toàn màn hình, 3 cột — dàn bài | xem trước | chi tiết block (tab Sản phẩm / Hiển thị).
  - Chọn sản phẩm: **side sheet bên phải, cao full màn hình**, có scrim; tìm kiếm + chip lọc + tick chọn nhiều; chân cố định "N đã chọn · còn chỗ M" + nút "Thêm N sản phẩm" (vô hiệu khi N = 0).
  - Lịch sử: cây Ngày → Nội dung → Thay đổi; mỗi thay đổi có icon trong ô màu theo loại (thêm / sửa / xoá); chi tiết là chip viền.
  - Thiết lập: tab ngang theo route `/settings/:tab`.

## Quy tắc giao diện

- Chữ hiển thị tiếng Việt có dấu; nhãn loại nội dung dùng `contentTypeLabel(type)`.
- Trạng thái lọc phải KHỚP dữ liệu đang hiển thị (chip "Chưa có block" đang chọn thì danh sách không được có nội dung đã có block).
- Mọi nút / ô nhập có nhãn đọc được (`aria-label` cho nút chỉ có icon); vùng bấm tối thiểu 40×40px; tương phản chữ ≥ 4.5:1.
- Có đủ trạng thái: đang tải (skeleton), rỗng, lỗi (kèm `request_id` từ body lỗi để người dùng báo hỗ trợ).
- Hành động mất dữ liệu (rời màn soạn khi chưa lưu, xoá block) phải xác nhận.
- Màn hẹp (iframe admin Haravan): sidebar thu gọn, bố cục không tràn ngang.
