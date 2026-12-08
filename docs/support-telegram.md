# Chat hỗ trợ qua Telegram

Shop nhắn trong khung chat góc dưới phải của app → tin vào **nhóm Telegram** của bạn, mỗi shop **một chủ đề (Topic) riêng** do bot tự tạo (tên chủ đề = tên shop · domain). Bạn mở chủ đề của shop và **gõ trả lời bình thường** → câu trả lời hiện lại trong khung chat của shop (app tự tải tin mới mỗi 5 giây khi khung mở, 60 giây khi đóng).

Thiếu một trong ba biến môi trường dưới đây thì khung chat tự ẩn, app vẫn chạy bình thường.

Nên dùng **2 bot / 2 nhóm**: một cho local (test), một cho production — mỗi bot chỉ có một địa chỉ webhook.

## 1. Tạo bot

1. Trên Telegram, mở **@BotFather** → `/newbot` → đặt tên và username (chỉ chữ, số, `_`, kết thúc bằng `bot`).
2. Lưu **token** `123456789:AA...`. Không dán token vào chat / ticket. Lộ token → `/revoke` với BotFather.

## 2. Tạo nhóm có Topics

1. Tạo nhóm mới (New Group), thêm bot vào nhóm.
2. Vào thông tin nhóm → **Edit** → bật **Topics**.
3. Vào **Administrators** → thêm bot làm admin, bật quyền **Manage Topics** (để bot tạo chủ đề cho từng shop).

## 3. Lấy chat id của nhóm

`getUpdates` không chạy khi bot đang có webhook, nên tạm xoá webhook trước:

```
https://api.telegram.org/bot<TOKEN>/deleteWebhook
```

Nhắn một tin bất kỳ trong nhóm, rồi mở:

```
https://api.telegram.org/bot<TOKEN>/getUpdates
```

Tìm `"chat":{"id":-100xxxxxxxxxx,"title":"...","is_forum":true` — số âm bắt đầu bằng `-100` là `TELEGRAM_CHAT_ID`.

## 4. Biến môi trường

`.env.local` (local) hoặc `.env.production` (VPS), mỗi biến một dòng:

```
TELEGRAM_BOT_TOKEN=<token>
TELEGRAM_CHAT_ID=<id nhóm, số âm -100...>
TELEGRAM_WEBHOOK_SECRET=<chuỗi ngẫu nhiên: chữ, số, _ và ->
```

Khởi động lại server (local: `npm run dev`; VPS: tạo lại container). Log khởi động phải có `support chat enabled`; nếu là `support chat disabled {"missing":[...]}` thì biến trong ngoặc đang thiếu.

## 5. Migration

Hai file, chạy theo thứ tự (local: `npx supabase migration up`; production: SQL Editor):

1. `20261208000000_support_messages.sql`
2. `20261208010000_support_threads.sql`

## 6. Đăng ký webhook

Production (chạy trên VPS, bash), **sau khi** đã deploy bản mới:

```bash
curl -s "https://api.telegram.org/bot<TOKEN>/setWebhook" \
  -d "url=https://<domain app>/api/telegram/webhook" \
  -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>"
```

Local: mở đường hầm `npx cloudflared tunnel --url http://localhost:<cổng dev>`, rồi trên PowerShell (một dòng):

```powershell
curl.exe -s "https://api.telegram.org/bot<TOKEN>/setWebhook" -d "url=https://xxxx.trycloudflare.com/api/telegram/webhook" -d "secret_token=<SECRET>" -d "drop_pending_updates=true"
```

Kiểm tra: `.../getWebhookInfo` → `url` đúng, không có `last_error_message`.

| `last_error_message` | Nguyên nhân |
|---|---|
| `401` | secret khi setWebhook khác biến môi trường |
| `404` | server chưa có bản mới / sai đường dẫn |
| lỗi kết nối | đường hầm đã tắt hoặc đổi địa chỉ (chạy lại setWebhook) |

## Dùng hằng ngày

- Mỗi shop một chủ đề; tin đầu tiên trong chủ đề là thông tin shop (tên, domain, Org).
- Trả lời: mở chủ đề của shop, **gõ bình thường** — không cần Reply.
- Nhắn ở chủ đề chung (General) thì bot nhắc trả lời trong chủ đề của shop; tin đó không gửi đi.
- Lỡ xoá chủ đề của một shop: lần tới shop nhắn, bot tự tạo chủ đề mới.

## Dữ liệu

- Bảng `support_messages` (tin nhắn) và `support_threads` (shop ↔ chủ đề), chỉ `service_role` đọc ghi.
- Gỡ app **không** xoá lịch sử chat (để hỗ trợ khi shop cài lại).
- Token bot không bao giờ ghi ra log (đường dẫn gọi Telegram được che thành `/bot:token/...`).
