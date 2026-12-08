# CLAUDE.md — Embedify (Haravan widget app)

Web app: admin SPA (React + Vite + React Router 8) + server (Hono đang thay Express, Node ≥ 22.22 — yêu cầu của react-router 8) + widget nhúng trên storefront Haravan.

## ✍️ Code Style
- KHÔNG thêm comment mới dưới mọi dạng (`//`, `/* */`, JSDoc, `{/* */}` trong JSX, `<!-- -->`, TODO / FIXME) — đặt tên biến, hàm, hằng số đủ rõ thay cho comment. Thống nhất với `.kiro/steering/00-quy-trinh.md`.
- Comment đã có sẵn: giữ nguyên; chỉ xoá khi xoá luôn đoạn code mà comment đó mô tả.
- TypeScript strict; không `any` (dùng type `Hrv*` của Omni hoặc `unknown`).
- Function components + hooks, không class component.

## 📁 Project Structure
```
src/
├── client/        # Admin SPA — chạy trên trình duyệt
│   ├── app/       # App shell, entry
│   ├── pages/     # Màn hình (MainPage, HistoryPage…)
│   ├── components/# UI tái sử dụng
│   ├── hooks/     # Custom hooks
│   ├── stores/    # State dùng chung (context / Zustand)
│   ├── types/     # Interface chỉ client dùng
│   ├── content/   # Dữ liệu hiển thị và câu chữ tiếng Việt chỉ client dùng (theme khuyên dùng, quyền lợi gói, tính năng ở trang Về, link app)
│   ├── services/  # Gọi /api/* qua apiClient
│   └── utils/     # Hàm thuần chỉ dùng ở client
├── server/        # Express — chạy trên Node
│   ├── haravan/   # auth/ (cài app, session), webhook/
│   ├── widget/    # Route /api/admin/*, /api/widget/*
│   ├── api/       # Proxy storefront
│   ├── db/        # Supabase (store phía server)
│   ├── lib/       # omni/ (Haravan API), http/, logger…
│   └── index.ts   # Entrypoint production
└── shared/        # Dùng chung client + server — KHÔNG DOM, KHÔNG Node API
    ├── types/     # Type/interface dùng chung (request/response API)
    ├── constants/ # Hằng số, enum `as const`, hợp đồng embed
    └── lib/       # Hàm thuần dùng chung
tests/             # Mirror đúng cấu trúc src/ (tests/server/…, tests/shared/…)
public/            # widget-snippet.js, widget-frame.html — URL cố định, shop đang trỏ vào
ops/               # Việc chạy ngoài app: sao lưu DB (backup/)
bitvite-docs/      # Tài liệu deploy production hiện tại — không đổi đường dẫn
google-apps-script/ # Script giữ Supabase không bị tạm dừng, đang chạy cho production — không đổi đường dẫn
```
- `src/client/lib/` hiện có là cấu trúc cũ: code mới đặt vào `services/` hoặc `utils/`, chuyển dần khi chạm vào.
- `public/widget-snippet.js`, `public/widget-frame.html` là JS thuần chạy trực tiếp trên storefront / trong iframe của shop — giữ nguyên JS, KHÔNG chuyển sang TypeScript hay đưa qua bundler.

## 🔄 Data flow and side effects
- **Client:** `services` (apiClient → `/api/*`) → `stores` → `hooks` → `pages` / `components`
- **Server:** route handler → `lib` / service (Omni gọi Haravan) → `db` (Supabase)
- Component không gọi `fetch` trực tiếp; side effect nằm trong `services` / `hooks`.
- Server không gọi Haravan bằng `fetch` hay path viết tay — dùng `createOmniClient(token)`.

## 🚧 Ranh giới (build sẽ fail nếu vi phạm)
- `client/` không import `server/`; `server/` không import `client/`.
- `shared/` chỉ import `shared/`; không dùng `Buffer`, `process`, `window`, `document`, `node:*`.
- Kiểm tra: `npm run typecheck:boundaries` (đã nằm trong `npm run build`).

## 🔤 Constants & types
- Không viết cứng chuỗi/số có ý nghĩa nghiệp vụ (loại nội dung, mã lỗi, route, class embed, giới hạn).
- Dùng object `as const` + type suy ra — không dùng TypeScript `enum`.
- Đặt tên cho điều kiện lặp lại (vd. `requiresBlogId(type)` thay vì `type === 'article' && …`).
- Rẽ nhánh theo một giá trị hữu hạn (ContentType, status…) → `switch` + nhánh `default` gán `never` để quên case là lỗi build. Không dùng chuỗi `if … else if` cho việc này.
- Function có từ 3 tham số trở lên (hoặc có tham số cùng kiểu dễ nhầm thứ tự) → nhận MỘT object input có type đặt tên, vd. `pushWidgetBlocks({ accessToken, content, blocks })`.

## 🛠️ Công cụ bắt buộc dùng
- Log server: `logger` (`server/lib/logger.ts`) — không `console.*` (trừ script CLI).
  - Lỗi trong hàm xử lý API: `logger('tênHàm', ApiRoute.Xxx, err, { org_id })` — ghi `fn` + `api` + stack; KHÔNG viết `logger.error('xxx failed', …)` tự do.
  - Handler Express bọc bằng `asyncMw`, route Hono dùng hàm CÓ TÊN (`async function getPublicBlocks(c)`) → lỗi không bắt vẫn tự log đúng tên hàm + mẫu route.
  - Không log giá trị người dùng gửi lên (dữ liệu khách); lỗi validation chỉ log đường dẫn trường + lý do.
- Gọi Haravan: `createOmniClient` (`server/haravan/api/client.ts`).
- Gọi API từ client: `api` (`client/lib/apiClient.ts`).
- ENV cài app: `getHaravanAuthConfig()` (`server/haravan/auth/config.ts`) — không đọc `process.env.HARAVAN_*` rải rác.
- `server/lib/` CHỈ chứa hạ tầng không biết gì về Haravan hay widget (logger, requestContext, http). Code riêng Haravan → `server/haravan/`; riêng tính năng widget → `server/widget/`.

## 🔐 Hợp đồng bên ngoài — KHÔNG đổi nếu chưa hỏi
- Path callback OAuth: `/api/haravan/oauth/callback`, `/api/auth/callback`; `/api/auth/install`, `/api/auth/login`.
- Cookie session `wg_sid`.
- `/widget-snippet.js`, `/widget-frame.html`, `/hook`.
- Định dạng embed trong body_html (`wg:embed:v1:`, class `wg-block-placeholder`, `data-wg-*`) — đã nằm trên shop đang chạy.

## 🧪 Testing
- Test đặt trong `tests/`, đúng đường dẫn tương ứng với `src/`, import bằng alias `@/…`.
- Sửa logic → thêm/cập nhật test. Không xoá assertion của test cũ để cho pass.
- Trước khi báo xong: `npm run build && npm test && npm run lint`.

## 🚀 Deploy production — khi được hỏi "hướng dẫn deploy"
- Quy trình chuẩn: `bitvite-docs/deploy-sau-ftp.md`. Đọc file đó rồi hướng dẫn theo, **không** dùng `git pull` hay `docker compose` trên VPS.
- VPS vào bằng **Bitvise** (SFTP + Terminal). Project ở `/app/app_widget`, container `haravan-widget`, image `haravan-widget:latest`, port `127.0.0.1:8090:8090`, env `/app/app_widget/.env.production` (không ghi đè khi upload).
- Thứ tự: commit + push GitHub → chạy migration mới trong `supabase/migrations/` trên Supabase production (SQL Editor) → SFTP code lên `/app/app_widget` (bỏ `node_modules/`, `dist/`, `dist-server/`, `.env.local`, `.git/`) → `docker build -f docker/Dockerfile -t haravan-widget:latest .` → `docker stop`/`rm` → `docker run` (lệnh trong doc) → kiểm tra `docker ps`, `curl -s http://127.0.0.1:8090/hook`, `docker logs` → `docker image prune -f` → gắn tag `release-YYYY-MM-DD` và push tag.
- Thêm biến môi trường mới: sửa `.env.production` trên VPS rồi `stop`/`rm`/`run` lại container (`docker restart` không đọc lại env).
- Sao lưu DB: `/app/app_widget_backup` (xem `ops/backup/README.md`), nằm ngoài thư mục project.

## 📊 Ops Hub — báo cáo về trung tâm quản lý app
- Mọi app Haravan tự gửi số liệu shop, gói và góp ý về Ops Hub theo đặc tả trong Project "Nghĩa": `claude/ops-hub-dac-ta-bao-cao-app.md`.
- Đọc đặc tả đó trước khi sửa DB liên quan đến shop, billing, gỡ/cài app hoặc góp ý. Không xoá thông tin shop khi gỡ app.

## 🔒 Context & File Reading
- Chỉ đọc file trong project đang làm việc, và chỉ khi cần cho task hiện tại — không quét toàn bộ repo khi không cần.
- Không đoán nội dung file — đọc trước khi sửa.
- Không đọc / ghi `.env*`.
- Thay đổi lớn (di chuyển nhiều file, đổi luồng đăng nhập, đổi hợp đồng bên ngoài): nêu kế hoạch và hỏi trước; commit mốc rollback trước khi làm.

## 🧠 Core Principles
- Write **simple, readable, maintainable** code.
- Follow the **single responsibility principle**: one component / module, one job.
- Avoid over-engineering: solve the problem, no more.
