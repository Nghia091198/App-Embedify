# Giữ Supabase Free không bị pause (Google Apps Script)

Supabase **Free** sẽ **pause project** sau khoảng **7 ngày không có hoạt động** (API/DB). Script này gọi API project **mỗi 15 phút** qua trigger của Google Apps Script — miễn phí, không cần VPS cron.

Code nằm tại: `google-apps-script/supabase-keepalive/Code.gs`

---

## Tổng quan

| Thành phần | Việc làm |
|------------|----------|
| Google Apps Script | `UrlFetchApp` ping `/auth/v1/health` + REST (anon key) |
| Time trigger | `everyMinutes(15)` → `pingSupabase` |
| Bí mật | **Script Properties** (không hardcode anon key lên Git) |

**Không dùng `SUPABASE_SERVICE_ROLE_KEY` trên GAS** — chỉ cần **anon key** (public). Service role trên script công khai = rủi ro bảo mật.

---

## Bước 1 — Tạo project Apps Script

1. Mở [https://script.google.com](https://script.google.com) → **New project**.
2. Đổi tên project (ví dụ `Supabase Keepalive`).
3. Xóa nội dung mặc định trong `Code.gs`, **dán toàn bộ** file `google-apps-script/supabase-keepalive/Code.gs` từ repo.
4. **Save** (Ctrl+S).

---

## Bước 2 — Cấu hình (bắt buộc)

**Cách A — sửa trực tiếp trong `Code.gs`** (dễ nhất):

```javascript
var CONFIG = {
  SUPABASE_URL: 'https://xxxxx.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  KEEPALIVE_TABLE: '',
};
```

Lấy URL + anon key: Supabase Dashboard → **Settings → API**.

**Cách B — Script Properties** (ưu tiên hơn CONFIG nếu trùng key):

| Property | Giá trị |
|----------|---------|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | Anon public key |

Sau khi sửa CONFIG, có thể chạy `syncConfigToScriptProperties()` để copy sang Properties.

**Không** set `KEEPALIVE_TABLE: 'widget_blocks'` — app Embedify query DB bằng **service role** trên server, RLS anon thường chặn. Script ping `/auth/v1/health` + `/storage/v1/bucket` là đủ cho anti-pause.

---

## Bước 3 — Authorize & test

1. Trong dropdown hàm, chọn **`testPingOnce`** → **Run**.
2. Lần đầu: **Review permissions** → chọn tài khoản Google → **Allow** (cần quyền gọi URL bên ngoài).
3. **Executions** (menu trái) → mở run vừa rồi → **Logs** phải có dạng:
   ```text
   [keepalive] 2026-06-02T... auth-health=200 | storage-status=200
   ```
4. Pass khi **có ít nhất một** endpoint trả **2xx** (thường `storage-status=200`). `auth-health=401` không có key hoặc do Supabase đổi API — không coi là pause nếu storage/rest vẫn 200.

---

## Bước 4 — Bật trigger 15 phút

1. Chọn hàm **`installKeepAliveTrigger`** → **Run** (một lần).
2. **Triggers** (icon đồng hồ menu trái) → phải thấy:
   - Function: `pingSupabase`
   - Event: **Time-driven** — **Every 15 minutes**

Gỡ trigger: chạy **`uninstallKeepAliveTrigger`**.

---

## Giới hạn & lưu ý

- **Google Apps Script**: trigger tối thiểu **1 phút** trên tài khoản thường; **15 phút** được hỗ trợ (`everyMinutes(15)`).
- **UrlFetchApp**: ~96 lần/ngày (15 phút) — xa dưới quota mặc định.
- Pause policy Supabase có thể đổi theo thời gian; ping định kỳ là cách phổ biến cộng đồng dùng, không thay SLA paid plan.
- Nếu project **đã pause**, vào Dashboard Supabase → **Restore project** trước, rồi bật lại trigger.
- **Production app** vẫn nên có traffic thật; script này là lớp phòng khi shop ít dùng admin.

---

## Security hardening (case tool bị tấn công)

Script hiện đã chặn các case phổ biến sau:

| Attack case | Rủi ro | Mitigation trong `Code.gs` |
|-------------|--------|-----------------------------|
| Bị sửa `SUPABASE_URL` sang host attacker | Lộ `anon key` qua `apikey`/`Authorization` header | Chỉ cho phép `https://*.supabase.co` |
| Endpoint trả redirect sang host khác | Header có thể bị forward sang domain lạ | `followRedirects: false` |
| Trigger chạy chồng nhau khi job cũ chưa xong | Spam request / quota burn / log nhiễu | `LockService.getScriptLock()` |
| Kẹt request quá lâu | Treo execution, fail dây chuyền | `timeout` cứng (`FETCH_TIMEOUT_MS`) |
| Inject `KEEPALIVE_TABLE` bẩn | Query path bất thường, khó debug | Regex whitelist tên bảng (`[a-zA-Z0-9_]+`) |

Khuyến nghị thêm:
- Giới hạn quyền edit Apps Script project (chỉ owner/admin tin cậy).
- Không bật Web App deployment cho script này (chỉ dùng trigger nội bộ).
- Bật trigger failure notifications để phát hiện sửa config bất thường.

---

## Troubleshooting

| Triệu chứng | Cách xử lý |
|-------------|------------|
| `Thiếu SUPABASE_URL` | Thêm Script property `SUPABASE_URL` |
| Execution failed 5xx | Supabase đang pause/down — restore trên dashboard |
| REST 401/403 | Bình thường nếu không có quyền; thêm `KEEPALIVE_TABLE` + RLS hoặc bỏ qua nếu auth-health 200 |
| Trigger không chạy | Kiểm tra **Triggers** → Failure notifications; chạy lại `installKeepAliveTrigger` |
| Muốn email khi lỗi | Trên trigger → **Notification** → **Notify me immediately** |

---

## File trong repo

```
google-apps-script/supabase-keepalive/
  Code.gs          ← copy vào script.google.com
```

Không commit anon key / URL thật vào Git — chỉ cấu hình trên Script Properties.
