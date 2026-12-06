# FOX-APP-STYLE

Bộ quy ước giao diện chung cho các app FOX. App mới chép đúng các giá trị dưới đây để nhìn giống nhau.

Nguyên tắc: **nhẹ, bo góc lớn, viền mảnh màu nhạt**. Navy là màu chủ đạo, vàng chỉ làm điểm nhấn nhỏ. Nền trắng.

## 1. Nền tảng

| Thành phần | Dùng |
|---|---|
| Font | **Roboto** 400 / 500 / 700 |
| Icon | **Material Symbols Rounded**. Không dùng emoji hay ký tự như ← ▼ ✕ làm icon |
| CSS | Tailwind, màu qua biến CSS `--md-*` (ba số RGB) để đổi sáng / tối |
| Chữ | Tiếng Việt có dấu, đủ tương phản (≥ 4.5:1) |

Tailwind đọc màu dạng `rgb(var(--md-primary) / <alpha-value>)`, nên viết được `border-primary/40`, `ring-primary/10`.

## 2. Màu (chế độ sáng)

| Token | Giá trị | Dùng cho |
|---|---|---|
| `primary` | `#1B2631` | Nút chính, tab và chip đang chọn |
| `accent` | `#F2C94C` | Điểm nhấn nhỏ (vạch mục chọn, hạng 1, chữ trên nền navy). Không dùng làm nền lớn |
| `background` / `surface` | `#FFFFFF` | Nền trang, thẻ, thanh trên, ô nhập |
| `on-surface` | `#1B2631` | Chữ chính |
| `on-surface-variant` | `#4A5568` | Chữ phụ, tiêu đề cột |
| `outline-variant` | `#E4E8EE` | **Viền mặc định** của thẻ, ô nhập, select, chip, popup |
| `line` | `#EEF1F5` | Đường kẻ trong bảng và danh sách |
| `hover` | `#F5F7FA` | Nền khi rê chuột |
| `subtle` | `#EEF2F7` | Nền nhỏ: khung xương tải, vòng hạng |
| `outline` | `#8A94A6` | Chỉ cho viền cần rõ (ví dụ ô bị lỗi). Không dùng làm viền thường |
| `danger` | `#C9352A` | Nút đỏ, lỗi |

Cặp màu nhẹ cho nhãn, ô icon, trạng thái (nền / chữ):

| Tone | Nền | Chữ | Ý nghĩa |
|---|---|---|---|
| `blue` | `#E3ECFF` | `#2350D6` | Bài viết, sửa, bấm xem |
| `plum` | `#F6E7F1` | `#8A3468` | Trang, giao diện |
| `teal` | `#DDF4F1` | `#0B7A6E` | Sản phẩm |
| `gold` | `#FFF3CF` | `#A26A00` | Thao tác, thêm giỏ sau khi bấm |
| `amber` | `#FFEFD6` | `#B25E00` | Cảnh báo, hết hàng |
| `coral` | `#FFE6E2` | `#C9352A` | Xoá, lỗi |
| `green` | `#DDF6E9` | `#0B7A4B` | Thêm mới, thành công, thêm giỏ trực tiếp, nút lưu |

Quy tắc: điểm nhấn dùng **tone nhẹ**. Không tô nền navy hay đen cho cả thẻ.

## 3. Bo góc và viền

| Thành phần | Bo góc | Class |
|---|---|---|
| Nút | pill, cao 40 px | `h-10 rounded-[20px]` |
| Thẻ, popup, bảng | 12 px | `rounded-xl` |
| Ô nhập, select, chip, nhãn trạng thái | 8 px | `rounded-lg` |
| Vòng hạng, nút icon tròn | tròn | `rounded-full` |

Không dùng `rounded` (4 px) hay `rounded-md` cho ô nhập, nút và thẻ.

Viền:

- Mặc định: `border border-outline-variant`.
- Thẻ thêm bóng: `shadow-card` (`0 1px 2px` và `0 4px 16px`, màu navy 6%).
- Khi focus: `focus:border-primary/40 focus:ring-2 focus:ring-primary/10`. Đậm nhẹ, có vòng sáng mờ.
- Không dùng viền đen hay `border-primary` đặc cho ô nhập.

## 4. Ô nhập

```
min-w-0 rounded-lg border border-outline-variant bg-surface px-3 py-1 text-sm
text-on-surface outline-none placeholder:text-on-surface-variant
focus:border-primary/40 focus:ring-2 focus:ring-primary/10
```

Ô tìm kiếm: cao 40 px, icon `search` bên trái, gợi ý bằng `placeholder`.

### Sửa tại chỗ và nút lưu

Dùng cho tiêu đề, tên, ghi chú sửa ngay trên màn hình:

- Bấm vào chữ thì chữ đổi thành ô nhập, có sẵn giá trị cũ, chọn hết.
- So với giá trị cũ mỗi lần gõ (bỏ khoảng trắng đầu cuối).
- **Chỉ khi khác** mới hiện icon `save`, nền `tone-green`, `rounded-lg`, đặt **cuối thanh**.
- Lưu: bấm icon, hoặc Enter khi đã khác. Huỷ: Esc.
- Bấm ra ngoài khi đã khác: không tự lưu, ô và icon vẫn giữ. Bấm ra ngoài khi chưa khác: đóng ô.

## 5. Select tùy chỉnh

**Mọi ô chọn đều dùng component `Select`.** Không dùng thẻ `<select>` của trình duyệt, vì popup gốc không đổi được kiểu và mỗi hệ điều hành một khác.

```tsx
<Select
  label="Nội dung"
  value={value}
  options={[{ value: '', label: 'Tất cả nội dung' }]}
  onChange={setValue}
/>
```

| Biến thể | Dùng khi | Hình dạng |
|---|---|---|
| `Field` (mặc định) | Biểu mẫu, bộ lọc có nhãn | Nhãn nhỏ phía trên, ô `rounded-lg` cao 40 px, viền nhạt |
| `Chip` | Bộ lọc trên thanh công cụ | Hiện "Nhãn: giá trị". Đang lọc (`active`) thì nền `primary` chữ trắng |
| `Compact` | Chỗ hẹp, ví dụ "số dòng mỗi trang" | Ô nhỏ, `rounded-lg`, chữ đậm vừa |

Props: `label`, `value`, `options` (`{ value, label }`), `onChange`, `disabled`, `variant`, `active`, `fullWidth`, `className`.

Popup:

- Vẽ ra `document.body` (portal), vị trí cố định, tự mở **lên hoặc xuống** theo chỗ trống, có `maxHeight`.
- Kiểu: `rounded-xl border border-outline-variant bg-surface py-1 shadow-lg`.
- Mỗi mục cao ≥ 40 px. Mục đang chọn: chữ `primary`, đậm vừa, icon `check` bên phải. Mục đang rê: nền `subtle`.
- Đóng khi bấm ra ngoài, cuộn hoặc đổi cỡ cửa sổ.

Bàn phím và truy cập:

| Phím | Việc |
|---|---|
| `↑` `↓` trên ô | Mở danh sách |
| `↑` `↓` `Home` `End` | Di chuyển trong danh sách |
| `Enter` / `Space` | Chọn |
| `Esc` | Đóng, trả focus về ô |
| `Tab` | Đóng |

Có `role="listbox"`, `aria-activedescendant`, `aria-expanded`, nhãn ẩn cho trình đọc màn hình.

Chép sang app khác: 4 file.

- `src/client/components/ui/Select.tsx`
- `src/client/lib/listboxNav.ts`
- `src/client/components/ui/Icon.tsx`
- `src/client/lib/cn.ts`

## 6. Nút

| Loại | Dùng | Kiểu |
|---|---|---|
| Filled | Hành động chính (mỗi vùng một nút) | Nền `primary`, chữ trắng |
| Tonal | Hành động phụ nổi bật | Nền `tone-blue-bg`, chữ `tone-blue-fg` |
| Outlined | Hành động phụ | Viền `primary`, chữ `primary` |
| Text | Hành động nhẹ | Chỉ chữ `primary` |
| Danger | Đăng ký, nâng cấp, việc cần chú ý | Nền `danger`, chữ trắng, quầng `ring-4 ring-danger/25` |

Vùng bấm tối thiểu **40 × 40 px**. Nút chỉ có icon phải có `aria-label`.

## 7. Thẻ, bảng, số liệu

Thẻ: `rounded-xl border border-outline-variant bg-surface shadow-card`, đệm 16 – 20 px.

Bảng:

- Tiêu đề cột `text-sm font-medium text-on-surface-variant`, nền trắng.
- Đường kẻ `border-line`. Hàng cao ≥ 48 px, nội dung căn trên.
- Chữ chính `font-medium`, dòng phụ `text-xs text-on-surface-variant`.
- Tên có thể bấm thì là link thật (`<a>`), rê chuột gạch chân.

Nhãn trạng thái: `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold`, kèm icon 18 px, màu theo cặp tone nhẹ.

Số liệu lớn: `text-3xl` đến `text-4xl font-bold text-on-surface`, dòng phụ `text-xs text-on-surface-variant`. Số xếp hạng: nhãn `rounded-lg` tone `green` kèm icon; hạng 1 dùng vòng `accent`.

## 8. Trạng thái màn hình

| Trạng thái | Cách làm |
|---|---|
| Đang tải | Khung xương `animate-pulse rounded-lg bg-subtle`, có `role="status"` |
| Rỗng | Icon 40 px màu `on-surface-variant`, một câu ngắn, một nút việc tiếp theo |
| Lỗi | Icon `error`, một câu, **mã yêu cầu** (`request_id`), nút "Thử lại" |
| Tắt tính năng | Dòng `bg-subtle rounded-lg` có icon `info` |

Hành động mất dữ liệu (xoá, rời màn khi chưa lưu) luôn hỏi xác nhận.

## 9. Bố cục

- Sidebar trái navy `#1B2631`, mục đang chọn nền `#2B3A4A` kèm vạch vàng 3 px bên trái. Thu gọn được thành cột icon 64 px.
- Thanh trên trắng: nút thu gọn menu, breadcrumb, trợ giúp, tên shop.
- Trạng thái lọc, trang, tab nằm trên URL.
- Màn hẹp (iframe): sidebar thu gọn, không tràn ngang.

## 10. Tài liệu API

Mọi app FOX đặt Swagger ở **`/api/docs`** (spec ở `/api/docs/openapi.json`), không link ra giao diện. Chi tiết và cách chép: `docs/SWAGGER.md`.

## 11. Biểu tượng ứng dụng

Một kiểu duy nhất cho sidebar, trang giới thiệu, favicon và biểu tượng điện thoại: **ô vuông bo góc màu vàng `#F2C94C`, bốn ô vuông bo nhỏ màu navy `#1B2631`, hai ô chéo mờ 70%**.

| Nơi dùng | File | Ghi chú |
|---|---|---|
| Sidebar, trang Về | `src/client/components/brand/BrandMark.tsx` | Đổi cỡ bằng `tileClassName`, `glyphClassName` |
| Tab trình duyệt | `public/favicon.svg` | 32 × 32, bo góc, hình ô to hơn một chút để dễ nhìn khi nhỏ |
| Dự phòng | `public/favicon-32.png` | Nền trong suốt |
| Điện thoại | `public/apple-touch-icon.png` | 180 × 180, phủ kín, **không bo góc** (iOS tự bo) |

App khác đổi màu thương hiệu thì sửa cả bốn nơi cùng lúc.