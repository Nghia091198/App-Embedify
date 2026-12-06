---
inclusion: fileMatch
fileMatchPattern: "src/server/**"
---

# Server — BẮT BUỘC

## Hono + Zod (đang chuyển từ Express)

- Route MỚI: viết bằng Hono, đăng ký trong `src/server/hono/app.ts` (`buildHonoApp` + thêm path vào `HONO_ROUTES`). KHÔNG thêm route Express mới.
- Route Express cũ: chỉ sửa khi task yêu cầu. Chuyển một nhóm route sang Hono = một thay đổi riêng, có kế hoạch, theo mẫu `src/server/widget/publicApi/routes.ts`.
- Mọi dữ liệu đầu vào (body, query, param) kiểm tra bằng Zod: `zValidator('json' | 'query' | 'param', schema, validationHook)`.
  - Endpoint PUBLIC giữ mã lỗi cũ: `validationHookWith(ApiErrorCode.MissingParams)`.
  - Schema dùng chung client / server → `src/shared/schemas/`; schema chỉ server dùng (cần hàm server) → cạnh handler.
  - Zod 4: trường không bắt buộc dùng `.optional()` TRƯỚC `.transform()`; giá trị sai kiểu cần bỏ qua (không loại cả request) dùng `.catch(…)`.
- Handler Hono là hàm CÓ TÊN (`async function getPublicBlocks(c) {…}`), không arrow ẩn danh — để log lỗi ghi đúng tên hàm.
- Handler Express bọc bằng `asyncMw` (`src/server/widget/http.ts`); kiểm tra session bằng `requireShopSession` / `requireAccessToken`.

## Lỗi và response

- Trả lỗi: Hono → `jsonError(c, ApiErrorCode.X, extra?)`; Express → `sendError(res, ApiErrorCode.X)`. Body lỗi luôn có `error` + `request_id`.
- Mã lỗi mới → thêm vào `ApiErrorCode` + `API_ERROR_STATUS` (`src/shared/constants/apiErrors.ts`). Không trả chuỗi lỗi tự do.
- Lỗi không bắt để `onAppError` (Hono) / `asyncMw` (Express) xử lý — không `try/catch` chỉ để log rồi ném lại.
- Response admin luôn mới: `Cache-Control: no-store` (`noStore(res)` hoặc `c.header('Cache-Control', 'no-store')`).

## Log — để điều tra sự cố

- Dùng `logger` (`src/server/lib/logger.ts`). KHÔNG `console.*` (trừ script CLI trong `src/server/scripts/`).
- Lỗi trong hàm xử lý API — cú pháp DUY NHẤT:
  ```ts
  logger('adminPostBlocks', ApiRoute.AdminBlocks, err, { org_id: shop.orgId });
  ```
  Không viết `logger.error('xxx failed', { err })` tự do.
- `request_id`, `trace_id`, mẫu route, `org_id` được logger tự gắn từ request context — không truyền tay.
- KHÔNG log: token, secret, cookie, giá trị người dùng gửi lên, email khách mua hàng. Lỗi validation chỉ log đường dẫn trường + lý do.

## Haravan, DB, cấu hình

- Haravan Open API: `createOmniClient(token)`. Domain khác của Haravan: `haravanRequest(HARAVAN_HOST.X, …)`.
- Cấu hình cài app: `getHaravanAuthConfig()`. Không đọc `process.env.HARAVAN_*` rải rác.
- Truy vấn Supabase chỉ trong `src/server/db/`. Đếm / gộp dữ liệu cho cả danh sách bằng MỘT truy vấn, không truy vấn từng dòng.
- Miễn billing theo org: `isBillingWhitelisted(orgId)` (`src/server/billing/billingWhitelist.ts`).
- Endpoint public (`/api/widget/blocks`, `/api/storefront/cart-add`): chỉ THÊM trường vào response, không đổi / xoá trường có sẵn.

## Thiết kế API admin (đích đến — áp dụng khi task yêu cầu tạo / chuyển endpoint)

Tài nguyên trên đường dẫn, bộ lọc trên query; không đặt `content_type` / `content_id` trong body.

| Method + path | Dùng cho |
|---|---|
| `GET /api/admin/dashboard` | Số liệu, cần xử lý, hoạt động gần đây |
| `GET /api/admin/contents/:type` `?q&status&page` | Danh sách nội dung (`:type` = article · page · product) |
| `GET /api/admin/contents/:type/:id` `?blog_id` | Chi tiết nội dung |
| `GET · PUT /api/admin/contents/:type/:id/blocks` | Đọc / lưu toàn bộ block |
| `GET /api/admin/products` `?q&collection_id&in_stock&page` | Sản phẩm |
| `GET /api/admin/collections` | Nhóm sản phẩm |
| `POST /api/admin/products/snapshots` | Snapshot theo danh sách id |
| `GET /api/admin/history` `?type&user&range&cursor` | Lịch sử |
| `GET · PATCH /api/admin/settings` | Thiết lập (PATCH chỉ gửi trường đổi) |
| `GET /api/admin/theme` | Nhận diện theme hệ sinh thái |

Path mới → thêm vào `ApiRoute` (`src/shared/constants/apiRoutes.ts`); path có tham số dựng bằng `buildApiPath`.
