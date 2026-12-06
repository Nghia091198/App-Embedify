# Chạy Embedify trên máy

Hướng dẫn khởi động source cho 2 trường hợp: **có ngrok** (làm việc đầy đủ với Haravan) và **không có ngrok**
(kiểm tra code, chạy bản production, hoặc chạy trên server có domain thật).

---

## 0. Chuẩn bị (làm 1 lần)

- **Node.js 22.22 trở lên** và npm (react-router 8 yêu cầu). Kiểm tra: `node -v` — bản thấp hơn sẽ báo lỗi `engines` khi `npm install`.
- Mở terminal tại thư mục gốc: `D:\My-App\App - Widget`
- Cài thư viện (lần đầu, hoặc mỗi khi `package.json` thay đổi):

  ```powershell
  npm install
  ```

### Biến môi trường

Server đọc các file `.env*` ở thư mục gốc theo thứ tự (file sau ghi đè file trước):

```
.env  <  .env.local  <  .env.<mode>  <  .env.<mode>.local
```

- `npm run dev` → mode `development` → thường dùng **`.env.local`**
- `npm start` → mode `production` → **`.env.production`** (lưu ý: `.env.local` cũng được nạp trước, rồi bị
  `.env.production` ghi đè — biến nào chỉ có trong `.env.local` vẫn có hiệu lực)
- Biến đã có sẵn trong môi trường (Docker, shell) **luôn thắng** file.
- Mẫu đầy đủ: **`.env.example`**

| Biến | Bắt buộc | Ý nghĩa |
|---|---|---|
| `HARAVAN_CLIENT_ID` | ✅ | Lấy trên Haravan Partners |
| `HARAVAN_CLIENT_SECRET` | ✅ | Lấy trên Haravan Partners (cũng dùng để xác thực webhook) |
| `HARAVAN_REDIRECT_URI` | ✅ | **Phải trùng khớp** Redirect URI đã đăng ký trên Partners, vd. `https://<domain>/api/auth/callback` |
| `APP_ORIGIN` | ✅ thực tế | Domain HTTPS của app, vd. `https://<domain>` — dùng làm URL iframe / ScriptTag trên shop |
| `SUPABASE_URL` | ✅ | URL project Supabase (`VITE_SUPABASE_URL` cũng được chấp nhận) |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Service role key — **chỉ để ở server**, không bao giờ đưa vào code client |
| `HARAVAN_WEBHOOK_VERIFY_TOKEN` | ✅ production | Production thiếu biến này → webhook bị từ chối; dev thì bỏ qua |
| `LOG_LEVEL` | | `debug` / `info` / `warn` / `error` — mặc định theo môi trường |
| `LOG_FORMAT` | | `pretty` (dễ đọc) / `json` (cho hệ thống gom log) — mặc định theo môi trường |
| `PORT`, `HOST`, `DIST_DIR` | | Chỉ cho `npm start`. Mặc định `8090`, `0.0.0.0`, `./dist` |
| `INTERNAL_STATS_TOKEN` | | Bảo vệ `/api/internal/api-stats` |
| `BILLING_ENABLED` | | Mặc định **tắt** (thiếu biến hoặc khác `true` đều là tắt). Đặt `BILLING_ENABLED=true` khi test billing ở máy: bật gói dùng thử, thanh trạng thái gói, giới hạn gói và webhook `app_subscriptions/update`. Cần khởi động lại server. Bật trên production: chạy thêm `npx tsx src/server/scripts/resubscribeAllShops.ts` một lần |
| `TRACKING_ENABLED` | | Mặc định **tắt** (thiếu biến hoặc khác `true` đều là tắt). `TRACKING_ENABLED=true` bật ghi lượt bấm sản phẩm và thêm giỏ từ block vào bảng `widget_events` (cần chạy `supabase db reset` hoặc các migration trong `supabase/migrations` trước). Cần khởi động lại server; shop thấy cờ ở lần tải trang kế tiếp |
| `BILLING_WHITELIST_ORG_IDS` | | orgId miễn billing, cách nhau bởi dấu phẩy (chỉ có tác dụng khi `BILLING_ENABLED=true`) |

> Thiếu `HARAVAN_CLIENT_ID` / `HARAVAN_CLIENT_SECRET` / `HARAVAN_REDIRECT_URI` → `npm start` **dừng ngay** và in rõ
> biến nào thiếu. `npm run dev` vẫn chạy nhưng báo `WARN haravan config … missing`.

---

## Database trên máy (Supabase local)

Nguồn chuẩn của cấu trúc database từ nay là **`supabase/migrations`**.

- `supabase/migrations/20261204000000_baseline.sql`: cấu trúc `public` xuất từ production, không có dữ liệu.
- Các migration sau baseline nằm cùng thư mục, chạy theo thứ tự tên file. Lịch sử cũ nằm trong git.
- Cấu hình CLI: `supabase/config.jsonc`.

### Chuẩn bị

- Cài Docker Desktop và Supabase CLI. Mở Docker trước khi chạy lệnh bên dưới.

### Lệnh hay dùng (chạy ở thư mục gốc)

| Lệnh | Việc |
|---|---|
| `supabase start` | Bật Supabase trên máy. Lần đầu tải image nên chậm. |
| `supabase status` | Xem URL, cổng và key đang chạy. |
| `supabase stop` | Tắt, giữ nguyên dữ liệu. Thêm `--no-backup` để xoá luôn dữ liệu. |
| `supabase db reset` | Xoá database ở máy rồi chạy lại toàn bộ `supabase/migrations` từ đầu. |

Cổng mặc định (theo `config.jsonc`): API `54321`, Postgres `54322`, Studio `54323` (mở `http://127.0.0.1:54323` để xem bảng).

### Nối app với database ở máy

1. Chạy `supabase start`, rồi `supabase status` (hoặc `supabase status -o env` để copy cho dễ).
2. Sửa `.env.local` (file này không được commit):

   ```
   SUPABASE_URL=http://127.0.0.1:54321
   SUPABASE_SERVICE_ROLE_KEY=<service_role key lấy từ supabase status>
   ```

   - `SUPABASE_URL` lấy từ mục **API URL**.
   - `SUPABASE_SERVICE_ROLE_KEY` lấy từ mục **service_role key** (bản CLI mới có thể ghi là **Secret key**). Key này chỉ dùng ở server.
3. Khởi động lại `npm run dev` (Vite chỉ đọc `.env*` lúc khởi động). Dòng log `supabase connected` báo kết nối được.

### Quy ước làm việc

- Muốn đổi cấu trúc database: `supabase migration new <ten_ngan>` để tạo file trong `supabase/migrations` (timestamp luôn sau baseline).
- **Migration mới luôn chạy `supabase db reset` ở máy trước**, kiểm tra app và test xong rồi mới chạy lên production.
- Không sửa `20261204000000_baseline.sql` sau khi đã dùng. Thay đổi mới viết thành migration mới.
- Không đưa `supabase/.temp` và `supabase/.branches` lên git (đã nằm trong `.gitignore`). `supabase/config.jsonc` và `supabase/migrations` thì phải commit.

### Lưu ý: database ở máy luôn rỗng

Sau `supabase start` lần đầu và sau mỗi lần `supabase db reset`, database không có shop, session hay block nào. Phải **cài lại app vào shop test qua ngrok** (làm theo mục A bên dưới) để có session đăng nhập. Dữ liệu ở production không liên quan tới database ở máy.

---

## A. Có ngrok — làm việc đầy đủ (đăng nhập admin, widget trên shop, webhook)

### Vì sao cần ngrok

Haravan chỉ redirect về **Redirect URI HTTPS đã đăng ký**, website shop chạy HTTPS nên trình duyệt chặn iframe từ
`http://localhost`, và Haravan gọi webhook tới URL công khai. `localhost` không đáp ứng được cả 3 điều này.

### Các bước

**1. Chạy dev** (terminal 1):

```powershell
npm run dev
```

Vite in ra địa chỉ local — mặc định `http://localhost:5173`. Nhớ **cổng** này.

**2. Mở tunnel** (terminal 2):

```powershell
ngrok http 5173
```

Hoặc dùng **domain cố định** (tài khoản ngrok miễn phí có 1 domain tĩnh — khuyên dùng, không phải sửa cấu hình mỗi lần):

```powershell
ngrok http --url=<ten-cua-ban>.ngrok-free.app 5173
```

**3. Cập nhật `.env.local`** cho khớp domain ngrok:

```
APP_ORIGIN=https://<domain-ngrok>
HARAVAN_REDIRECT_URI=https://<domain-ngrok>/api/auth/callback
```

**4. Cập nhật Redirect URI trên Haravan Partners** cho **trùng khớp** `HARAVAN_REDIRECT_URI`
(chỉ cần làm khi domain ngrok thay đổi).

**5. Khởi động lại `npm run dev`** (Vite chỉ đọc `.env*` lúc khởi động).

**6. Kiểm tra terminal** — ngay sau khi Vite chạy phải có:

```
INFO  logger ready       {"mode":"development",…}
INFO  haravan config     {"client_id_set":true,"redirect_uri":"https://<domain-ngrok>/api/auth/callback","app_origin":"https://<domain-ngrok>"}
INFO  supabase connected {"ms":…}
INFO  routes ready       {…}
```

`redirect_uri` và `app_origin` phải là **domain ngrok hiện tại**.

**7. Mở app** từ trang quản trị Haravan (Ứng dụng → Embedify) hoặc vào `https://<domain-ngrok>`.

> Vite đã bật `allowedHosts: true` — domain ngrok **không** bị chặn, không cần sửa `vite.config.ts`.

---

## B. Không có ngrok

### B1. Chỉ kiểm tra code (không cần Haravan, không cần mạng ngoài)

```powershell
npm test                       # unit test
npm run lint
npm run typecheck:boundaries   # ranh giới client / server / shared
npm run build                  # build đầy đủ (đã gồm typecheck)
```

Đây là bộ lệnh **bắt buộc chạy trước khi commit** (xem `CLAUDE.md`).

### B2. Chạy bản production trên máy

Dùng để thử đúng bản sẽ deploy (server Node + SPA đã build).

```powershell
npm run build
npm start
```

- Server chạy ở `http://localhost:8090` (đổi bằng `PORT`).
- Kiểm tra sống: mở `http://localhost:8090/health`.
- Terminal in `server listening …` rồi 4 dòng báo cáo khởi động như mục A.6.

**Giới hạn:** không đăng nhập admin được (Haravan không redirect về `localhost`), widget trên shop không gọi được
về máy. Dùng để kiểm tra server khởi động, kết nối Supabase, và gọi thử API public, ví dụ:

```powershell
curl "http://localhost:8090/api/widget/blocks?content_type=page&content_id=1&org_id=1"
```

> `/health` chỉ có ở server production (`npm start`, Docker) — `npm run dev` không có route này.

### B3. Chạy trên server có domain thật (Docker) — dùng thật, không cần ngrok

Trên server (VPS) đã có domain HTTPS trỏ về:

1. Tạo `.env.production` ở thư mục gốc với `APP_ORIGIN` / `HARAVAN_REDIRECT_URI` là **domain thật**.
2. Build và chạy:

   ```bash
   docker compose -f docker/docker-compose.yml up -d --build
   ```

3. Container chỉ mở `127.0.0.1:8090` (không lộ ra ngoài) → cần **reverse proxy HTTPS** (Nginx, Caddy…) chuyển
   `https://<domain>` → `http://127.0.0.1:8090`.
4. Xem log: `docker compose -f docker/docker-compose.yml logs -f app`
5. Healthcheck Docker tự gọi `/health` mỗi 30 giây.

Chi tiết thêm: `docker/README.md`.

---

## Lỗi thường gặp

| Triệu chứng | Nguyên nhân | Cách xử lý |
|---|---|---|
| Haravan báo `redirect_uri` không hợp lệ | `HARAVAN_REDIRECT_URI` khác Redirect URI trên Partners (thường do domain ngrok đổi) | Sửa cho trùng khớp cả 2 nơi, khởi động lại `npm run dev` |
| `ERROR supabase connection failed` | Sai `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`, hoặc mất mạng | Kiểm tra 2 biến; dòng log có thời gian chờ và lý do |
| `WARN haravan config … missing` | Thiếu biến Haravan | Bổ sung biến được liệt kê trong `missing` |
| `npm start` thoát ngay, báo thiếu biến | Thiếu biến Haravan bắt buộc | Như trên — server cố ý không chạy khi thiếu |
| Mở app bị chuyển mãi về trang cấp quyền | Chưa có session, hoặc cookie bị chặn | Mở app từ trang quản trị Haravan; kiểm tra `APP_ORIGIN` đúng domain đang mở |
| Sửa `widget-snippet.js` mà shop chưa đổi | File tĩnh cache 5 phút | Đợi 5 phút / hard reload; Console hiện `[wg] snippet loaded <phiên bản>` |
| Port 5173 / 8090 đã bị dùng | Còn tiến trình cũ | Tắt tiến trình cũ, hoặc đặt `PORT` khác (chỉ `npm start`) |
| Webhook bị từ chối ở production | Thiếu `HARAVAN_WEBHOOK_VERIFY_TOKEN` | Thêm biến vào `.env.production` |

## Điều tra khi gặp lỗi

- Mỗi response có header **`x-request-id`** (xem ở DevTools → Network); response lỗi có thêm `request_id` trong body.
- Tìm mã đó trong log terminal: mọi dòng của cùng request có chung `request_id` / `trace_id`.
- Dòng lỗi dạng `<tênHàm> failed {"fn":…,"api":…,"err":{…stack}}` cho biết **hàm nào, API nào** gây lỗi.
