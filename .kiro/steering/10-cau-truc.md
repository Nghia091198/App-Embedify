---
inclusion: always
---

# Cấu trúc dự án — BẮT BUỘC

Stack: admin SPA (React 19 + Vite + Tailwind + React Router 8) · server Node ≥ 22.22 (Hono đang thay Express) · Supabase · Zod · TypeScript strict.

Node ≥ 22.22 là yêu cầu của react-router 8 (`engines` trong `package.json`, image Docker `node:22-bookworm-slim`). Không hạ phiên bản Node, không đổi phiên bản trong Dockerfile khi task không yêu cầu.

## Sơ đồ thư mục — đặt code đúng chỗ

```
src/
├── client/                 Admin SPA, chạy trên trình duyệt
│   ├── app/                App shell, entry, router
│   ├── pages/              Một file = một màn (MainPage, HistoryPage…)
│   ├── components/         UI tái sử dụng; nhóm theo màn khi chỉ một màn dùng (components/editor/, components/settings/, components/layout/)
│   ├── hooks/              Custom hook: state, cache, side effect
│   ├── services/           Gọi /api/* qua `api` — MỘT file theo nhóm nghiệp vụ (blocksService, contentsService…)
│   ├── stores/             State dùng chung nhiều màn
│   ├── types/              Interface chỉ client dùng
│   ├── content/            Dữ liệu hiển thị và câu chữ tiếng Việt chỉ client dùng (theme khuyên dùng, quyền lợi gói, tính năng ở trang Về, link app)
│   ├── utils/              Hàm thuần chỉ client dùng
│   └── lib/                Cấu trúc cũ — code MỚI không đặt ở đây
├── server/
│   ├── hono/               Khung Hono: createApp, app.ts (HONO_ROUTES), middleware/, errors.ts, validation.ts
│   ├── haravan/            Mọi thứ về Haravan: api/ (transport, client), auth/, services/, webhook/, types/
│   ├── widget/<nghiệp vụ>/ blocks/, contents/, products/, history/, config/, theme/, snippet/, publicApi/
│   │                       mỗi thư mục: handlers.ts (hoặc routes.ts với Hono) + logic thuần + schema riêng nếu cần
│   ├── billing/            Billing, whitelist miễn phí
│   ├── db/                 Truy vấn Supabase — chỉ tầng này gọi `getSupabaseAdmin()`
│   ├── lib/                Hạ tầng chung, KHÔNG biết về Haravan hay widget (logger, http client, tracing, requestContext)
│   └── config/             Đọc cấu hình môi trường
└── shared/                 Dùng chung client + server — KHÔNG DOM, KHÔNG Node API
    ├── constants/          Hằng số, object `as const` (ApiRoute, ApiErrorCode, ContentType, hợp đồng embed / theme)
    ├── schemas/            Schema Zod (request, khai báo theme…)
    ├── types/              Kiểu dữ liệu, kiểu request / response API
    └── lib/                Hàm thuần dùng chung
public/                     widget-snippet.js, widget-frame.html — JS THUẦN chạy trên shop, KHÔNG chuyển TypeScript, KHÔNG đưa qua bundler
ops/                        Việc chạy ngoài app: sao lưu DB (backup/)
bitvite-docs/               Tài liệu deploy production hiện tại — KHÔNG di chuyển / sửa đường dẫn
google-apps-script/         Script giữ Supabase không bị tạm dừng, đang chạy cho production — KHÔNG di chuyển / sửa
tests/                      Mirror đúng src/ (src/server/x/y.ts → tests/server/x/y.test.ts)
docs/                       Tài liệu; docs/design/ chứa prototype giao diện
```

Không chắc file mới thuộc thư mục nào → hỏi, không tự tạo thư mục mới ở cấp cao nhất.

## Luồng dữ liệu

- **Client:** `services` (gọi `api`) → `hooks` / `stores` → `pages` / `components`.
  - Component KHÔNG gọi `fetch`, KHÔNG gọi `api` trực tiếp. Chỉ `client/lib/apiClient.ts` được gọi `fetch`.
- **Server:** route / handler → logic nghiệp vụ (`widget/<nghiệp vụ>/`, `haravan/services/`) → `db/`.
  - Gọi Haravan Open API: chỉ qua `createOmniClient(token)` (`server/haravan/api/client.ts`). Không `fetch` / path viết tay.
  - Gọi domain Haravan khác (accounts, webhook): `haravanRequest(HARAVAN_HOST.X, path, opts)`.
  - Logic nghiệp vụ không phụ thuộc framework: nhận dữ liệu đã kiểm tra, trả kết quả có tên (`{ kind: 'ok' } | { kind: 'blog_id_required' }`); route lo request / response.

## Ranh giới import (build fail nếu vi phạm — `npm run typecheck:boundaries`)

- `client/`, `storefront/` không import `server/`. `server/` không import `client/`.
- `shared/` chỉ import `shared/`; không dùng `Buffer`, `process`, `window`, `document`, `node:*`.
- `shared/constants/` KHÔNG import `zod` hay `shared/schemas/` (client import hằng số → kéo zod vào bundle). Chiều đúng: schema import hằng số.
- `client/` không import `zod` / `shared/schemas/` ở runtime — chỉ `import type`.
- Import trong client dùng alias `@/…`; server dùng đường dẫn tương đối có đuôi `.js`.

## Hằng số, kiểu dữ liệu, tên

- Không viết cứng chuỗi / số có nghĩa nghiệp vụ: route API → `ApiRoute`; mã lỗi → `ApiErrorCode`; loại nội dung → `ContentType`; giới hạn, thời gian chờ → hằng số có tên.
- Enum: object `as const` + type suy ra. KHÔNG dùng TypeScript `enum`.
- Rẽ nhánh theo loại nội dung / trạng thái: `switch` có nhánh `default` gán `never`. Không so sánh chuỗi rời rạc.
- Hàm có từ 3 tham số, hoặc tham số dễ nhầm thứ tự → nhận một object.
- Kiểu dữ liệu đặt trong `types/` (hoặc suy ra từ schema Zod bằng `z.infer` / `z.output`); không khai báo `interface` trùng với schema.
- TypeScript strict, không `any` (dùng `unknown` rồi thu hẹp, hoặc kiểu `Hrv*` của Haravan).
- Function component + hook. Không class component.
- Một file / một module làm một việc. Không over-engineer: làm đúng yêu cầu.
