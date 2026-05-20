Bước 1 — Xác nhận image mới đã có
docker images haravan-widget
Phải thấy dòng haravan-widget latest ... với CREATED vài phút/giờ gần đây.

Bước 2 — Dừng & xóa container cũ
docker stop haravan-widget
docker rm haravan-widget
Bước 3 — Chạy lại bằng image mới
Nếu lần trước bạn dùng .env.production ở /app/app_widget:

cd /app/app_widget
docker run -d \
  --name haravan-widget \
  --restart unless-stopped \
  --env-file .env.production \
  -p 127.0.0.1:8090:8090 \
  haravan-widget:latest
(Nếu file env nằm chỗ khác, đổi --env-file cho đúng.)

Bước 4 — Kiểm tra
docker ps --format "table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}"
Kỳ vọng:

NAMES: haravan-widget
IMAGE: haravan-widget:latest (không còn chỉ ID cũ ad248b15bff2)
STATUS: Up ... (vài giây/phút, không phải 5 days)
curl -s http://127.0.0.1:8090/hook
docker logs --tail=30 haravan-widget
Nếu không nhớ lệnh docker run cũ
Xem cấu hình container cũ trước khi xóa (lần sau chạy trước bước 2):

docker inspect haravan-widget --format '{{json .Config.Env}}' | head -c 500
docker inspect haravan-widget --format '{{.HostConfig.PortBindings}}'
Lưu ý
Upload code mới lên VPS trước khi docker build — nếu chỉ build trên VPS mà chưa SFTP file mới, image vẫn là code cũ.
Nginx proxy 8090 không cần đổi — chỉ container đổi.
Image cũ ad248b15bff2 có thể xóa sau khi chạy ổn: docker image prune -f
Sau khi chạy xong, gửi lại một dòng docker ps (cột NAMES / IMAGE / STATUS) nếu IMAGE vẫn không hiện haravan-widget:latest.


Deploy container đã đúng image mới (haravan-widget:latest, Up 5 seconds). Tiếp theo chỉ cần kiểm tra và test nhanh:

1. Trên VPS (SSH)
# App có trả lời không
curl -s http://127.0.0.1:8090/hook
# Log lỗi khởi động (nếu có)
docker logs --tail=50 haravan-widget
Kỳ vọng /hook trả JSON OK (không 502/connection refused).

2. Qua domain (trình duyệt)
Mở https://domain-app-của-bạn (domain trỏ nginx → 127.0.0.1:8090):

Việc	Kỳ vọng
Mở app admin
Trang load, không trắng
Đăng nhập Haravan
OAuth OK, vào được danh sách nội dung
Tab Cài đặt → HTML/CSS
Thấy ô Selector badge giỏ, pane hướng dẫn
Lưu thiết lập
Toast thành công
Ctrl+F5 nếu UI vẫn giống bản cũ (cache trình duyệt).

3. Storefront (shop Haravan)
Mở trang có widget → block hiển thị, thêm giỏ được.
Nếu đã cấu hình selector badge giỏ → số trên header theme cập nhật sau khi thêm giỏ.
File widget-snippet.js trên shop: hard refresh hoặc đợi cache (~5 phút) nếu snippet host trên domain app