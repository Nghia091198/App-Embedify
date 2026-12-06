---
inclusion: always
---

# Hợp đồng bên ngoài và test — BẮT BUỘC

## Hợp đồng bên ngoài — KHÔNG đổi khi chưa hỏi

Đang chạy trên Haravan Partners hoặc trên website các shop. Đổi sai = hỏng shop đang dùng.

| Hợp đồng | Nằm ở |
|---|---|
| `/api/auth/install`, `/api/auth/login`, `/api/auth/callback`, `/api/haravan/oauth/callback` | Đăng ký trên Haravan Partners |
| `/hook` | Webhook Haravan |
| `/api/widget/blocks`, `/api/storefront/cart-add` (path, tham số, mã lỗi, các trường response) | `public/widget-frame.html`, `public/widget-snippet.js` trên shop |
| `/api/t/events` (path, body `{ events: [...] }` gửi bằng `sendBeacon` kiểu `text/plain`, tối đa 20 sự kiện / 16 KB, mã lỗi, `204` khi tắt) | `public/widget-snippet.js` trên shop; schema ở `src/shared/schemas/trackEvents.ts` |
| Cờ `config.tracking_enabled` trong response `/api/widget/blocks`; tin `postMessage`: `wg-config.trackingEnabled`, `productId` trong `wg-add-to-cart` và `wg-navigate`, `wg-product-click` | `public/widget-frame.html` ↔ `public/widget-snippet.js` |
| `localStorage` `wg_vid` (mã khách ẩn danh) | `public/widget-snippet.js`, `src/shared/constants/tracking.ts` |
| `/widget-snippet.js`, `/widget-frame.html` (URL cố định) | ScriptTag + iframe trên shop |
| Cookie `wg_sid` | Session admin |
| Định dạng embed trong `body_html`: `wg:embed:v1:`, class `wg-block-placeholder`, thuộc tính `data-wg-*` | `src/shared/constants/embedContract.ts` |
| Vị trí block `start` · `after_p_N` · `end` (đếm `</p>` sau `prepareBodyForPlacement`) | `src/shared/lib/paragraphSlots.ts` |
| Hợp đồng theme: `#embedify-theme`, `data-emb-product-id`, phiên bản hợp đồng, `cartApi` | `src/shared/constants/themeContract.ts` |
| Link Haravan mở app: `?product_id`, `?article_id&blog_id`, `?page_id` | Chuyển hướng sang route mới, giữ vĩnh viễn |

- Endpoint public: chỉ THÊM trường mới, không đổi / xoá trường có sẵn.
- `public/*.js`, `public/*.html`: JavaScript thuần, giữ tương thích ngược, chỉ thêm. Đổi hằng số ở đây → đổi cùng hằng số trong `src/shared/constants/` (test đối chiếu sẽ báo nếu lệch).

## Test

- Test đặt trong `tests/`, mirror đúng `src/` (`src/server/widget/blocks/blockInput.ts` → `tests/server/widget/blocks/blockInput.test.ts`). Import bằng alias `@/…`.
- Sửa logic → thêm / cập nhật test cho đúng hành vi mới.
- KHÔNG xoá, nới lỏng hoặc `skip` assertion của test cũ để test pass. Test cũ fail → sửa code, hoặc dừng và báo nếu nghĩ test cũ sai.
- Hàm thuần (parse, chuẩn hoá, tính toán, schema Zod): bắt buộc có test, gồm cả trường hợp biên (rỗng, sai kiểu, vượt giới hạn).
- Route Hono: test bằng `app.request()` (mẫu: `tests/server/widget/publicApi/routes.test.ts`); mock logger dạng hàm gọi được:
  `Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() })`.
- Hợp đồng bên ngoài có test khoá giá trị (`embedContract`, `apiRoutes`, `themeContract`, `oauthErrors`) — không sửa giá trị trong test để khớp code.
