# Sao lưu DB production

Chạy trên VPS (vào bằng Bitvise), mỗi ngày lúc 02:00 giờ Việt Nam. Dùng `pg_dump` trong container `postgres:17-alpine`, chạy xong tự xoá, không đụng tới container `haravan-widget`.

| File trong repo | Trên VPS |
|---|---|
| `backup-db.sh` | `/app/app_widget_backup/backup-db.sh` |
| `app-widget-backup` (lịch cron) | `/etc/cron.d/app-widget-backup` |
| — | `/app/app_widget_backup/backup.env` (mật khẩu, không đưa vào git) |
| — | `/app/app_widget_backup/dumps/` (các bản sao lưu) |
| — | `/app/app_widget_backup/backup.log` |

Thư mục sao lưu nằm cạnh `/app/app_widget`, không nằm bên trong, để `docker build` không đóng `backup.env` và dumps vào image, và deploy không xoá mất bản sao lưu.

Bản dump chỉ gồm schema `public`, bỏ dữ liệu `haravan_sessions` và `haravan_oauth_states` (token, phiên đăng nhập).

## Cài lần đầu

1. Tạo thư mục:
   ```bash
   mkdir -p /app/app_widget_backup/dumps
   ```
2. SFTP: chép `backup-db.sh` và `app-widget-backup` vào `/app/app_widget_backup/`.
3. Sửa xuống dòng kiểu Windows và cấp quyền:
   ```bash
   cd /app/app_widget_backup
   sed -i 's/\r$//' backup-db.sh app-widget-backup
   chmod 700 backup-db.sh
   ```
4. Tạo `backup.env`:
   ```bash
   nano /app/app_widget_backup/backup.env
   chmod 600 /app/app_widget_backup/backup.env
   ```
   ```
   DB_HOST=<host Session pooler trên Supabase>
   DB_USER=postgres.<project-ref>
   DB_PASSWORD=<mật khẩu database>
   KEEP_LOCAL=30
   RCLONE_REMOTE=
   ```
   Tuỳ chọn: `DB_PORT` (5432), `DB_NAME` (postgres), `PG_IMAGE` (postgres:17-alpine), `KEEP_REMOTE_DAYS` (30).
5. Chạy thử:
   ```bash
   /app/app_widget_backup/backup-db.sh
   ls -lh /app/app_widget_backup/dumps
   ```
   Thành công khi in ra `OK embedify-<ngày giờ>.sql.gz <dung lượng>`.
6. Cài lịch:
   ```bash
   cp /app/app_widget_backup/app-widget-backup /etc/cron.d/app-widget-backup
   chmod 644 /etc/cron.d/app-widget-backup
   ```

## Cập nhật

Sửa file trong repo, chép lại lên VPS qua SFTP, rồi chạy lại bước 3 (và bước 6 nếu đổi lịch).

Tên file cron không được có dấu chấm, vì Ubuntu/Debian bỏ qua những file đó trong `/etc/cron.d`. File phải kết thúc bằng một dòng trống.

## Kiểm tra

```bash
tail -n 5 /app/app_widget_backup/backup.log
ls -lh /app/app_widget_backup/dumps
```

## Khôi phục

Khôi phục vào DB local trước để kiểm tra, không chạy thẳng lên production.

Bản dump có lệnh `\restrict` / `\unrestrict` của `pg_dump` 17.6+, nên cần `psql` 17.6 trở lên. Dùng cùng image với lúc sao lưu:
```bash
gunzip -c embedify-<ngày giờ>.sql.gz | docker run --rm -i postgres:17-alpine psql "<connection string>"
```

## Bản sao ngoài VPS: Backblaze B2 (rclone)

Dùng B2 thay Google Drive vì B2 dùng key cố định, không cần màn hình OAuth, domain hay mã đăng nhập hết hạn.

1. Trên Backblaze (tài khoản sao lưu riêng): tạo bucket Private, bật Encryption, tắt Object Lock. Tạo Application Key chỉ cho bucket đó, quyền Read and Write.
2. Trên VPS:
   ```bash
   curl https://rclone.org/install.sh | bash
   rclone config
   ```
   Tạo remote tên `b2`, Storage `b2`, nhập keyID và applicationKey, đặt `hard_delete` = `true` để bản cũ bị xoá thật.
3. Trong `backup.env`: `RCLONE_REMOTE=b2:<tên-bucket>/embedify`.

Cấu hình rclone (có key) nằm ở `/root/.config/rclone/rclone.conf` trên VPS, không đưa vào git. Script đẩy mỗi bản lên B2 và xoá bản cũ hơn `KEEP_REMOTE_DAYS` ngày.
