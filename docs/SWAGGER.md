# Trang Swagger (tài liệu API)

Trang này **không có link** trong giao diện admin, sidebar hay `index.html`. Chỉ mở bằng địa chỉ bên dưới.

## Địa chỉ

| Môi trường | Trang Swagger | File spec (JSON) |
|---|---|---|
| Máy bạn, `npm run dev` | `http://localhost:5173/api/docs` | `http://localhost:5173/api/docs/openapi.json` |
| Máy bạn, `npm start` | `http://localhost:8090/api/docs` | `http://localhost:8090/api/docs/openapi.json` |
| Qua ngrok | `https://<domain-ngrok>/api/docs` | `https://<domain-ngrok>/api/docs/openapi.json` |
| Server thật | `https://<APP_ORIGIN>/api/docs` | `https://<APP_ORIGIN>/api/docs/openapi.json` |

## Bật / tắt

| Biến môi trường | Ý nghĩa |
|---|---|
| `API_DOCS_ENABLED=true` | Bật trang, kể cả khi `NODE_ENV=production` |
| `API_DOCS_ENABLED=false` | Tắt trang ở mọi môi trường |
| (không đặt) | Bật khi không phải production, tắt khi production |

Khi tắt, cả hai địa chỉ trả `404`. Trang có `noindex` nên công cụ tìm kiếm không lập chỉ mục.

## Gọi thử (Try it out)

- API admin dùng cookie `wg_sid`. **Đăng nhập app trước** trên cùng domain, rồi mở trang Swagger ở tab khác.
- API public (`/api/widget/blocks`, `/api/storefront/cart-add`, `/api/t/events`) gọi thử được không cần đăng nhập.
- Swagger UI tải từ `unpkg.com`, nên cần có mạng để trang hiện đủ.

## Thêm API mới vào tài liệu

1. Mở `src/server/docs/openapi.ts`.
2. Thêm một dòng vào mảng `OPERATIONS`: `method`, `path` (lấy từ `ApiRoute`), `tag`, `summary`, `admin`, và schema Zod của `query`, `params`, `body` nếu có.
3. Tham số được sinh thẳng từ schema Zod, không viết tay.

Test `tests/server/docs/docsRoutes.test.ts` sẽ báo lỗi nếu một route Hono đã chuyển mà chưa có trong tài liệu.

## Quy ước chung cho mọi app FOX

Mọi app FOX build tài liệu API **đúng một đường dẫn này**, để nhớ một link cho tất cả:

| Việc | Đường dẫn cố định |
|---|---|
| Trang Swagger | `/api/docs` |
| File spec (JSON) | `/api/docs/openapi.json` |

Quy tắc:

- **Đúng `/api/docs`**, không dùng `/swagger`, `/docs` hay `/api-docs`. Đường dẫn phải bắt đầu bằng `/api/` vì proxy dev (Vite) chỉ chuyển tiếp `/api/` và `/hook` sang server; `/api-docs` sẽ không tới được.
- **Không link ra giao diện.** Chỉ ghi địa chỉ vào docs (file này).
- Trang và spec có `X-Robots-Tag: noindex`, trang có `<meta name="robots" content="noindex,nofollow">`.
- Biến môi trường `API_DOCS_ENABLED`: `true` bật, `false` tắt, không đặt thì bật khi không phải production. Khi tắt trả `404`.
- Spec sinh từ schema Zod đang dùng để kiểm tra dữ liệu, không viết tay từng tham số. Mỗi API khai báo một dòng (`method`, `path`, `tag`, `summary`, `admin`, schema `query` / `params` / `body`).
- Một test chặn việc quên: mọi route đã đăng ký phải có trong tài liệu.
- API cần đăng nhập khai báo cookie phiên (`apiKey` trong cookie). API public để `security: []`.

Chép sang app khác: `src/server/docs/config.ts`, `openapi.ts`, `routes.ts`, rồi đăng ký `registerApiDocsRoutes(app)` và hai đường dẫn trên vào danh sách route.
