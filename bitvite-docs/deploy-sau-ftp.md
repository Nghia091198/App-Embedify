# Deploy lại trên VPS (Bitvise) sau khi upload FTP

Hướng dẫn deploy lại app **Embedify / Haravan Widget** trên VPS qua **Bitvise SSH Client** (SFTP + Terminal), theo setup container `haravan-widget`.

---

## Tổng quan

| Bước | Ở đâu | Việc làm |
|------|--------|----------|
| 1 | Máy bạn | Upload code lên VPS (FTP/SFTP) |
| 2 | Bitvise Terminal | `docker build` image mới |
| 3 | Bitvise Terminal | Dừng container cũ → chạy container mới |
| 4 | Bitvise Terminal | Xóa image Docker cũ / layer thừa |
| 5 | Trình duyệt | Test app + storefront |

**Thư mục project trên VPS (mặc định):** `/app/app_widget`

**Container:** `haravan-widget`  
**Image:** `haravan-widget:latest`  
**Port:** `127.0.0.1:8090:8090` (Nginx proxy ra domain public)

---

## Bước 0 — Upload FTP (Bitvise SFTP)

1. Mở **Bitvise SSH Client** → kết nối VPS.
2. Tab **SFTP**, vào thư mục project (ví dụ `/app/app_widget`).
3. Upload **toàn bộ** thư mục project (hoặc chỉ file đã đổi).

**Không upload** (không cần cho Docker build trên VPS):

- `node_modules/`
- `dist/`
- `.env.local`
- `.git/` (tùy chọn)

**Giữ nguyên trên VPS:** `.env.production` — không ghi đè bằng file local.

> **Quan trọng:** Phải upload code **trước** khi chạy `docker build` trên VPS. Chỉ build mà chưa SFTP file mới → image vẫn là code cũ.

---

## Bước 1 — SSH Terminal (Bitvise)

Tab **Terminal** (SSH vào VPS).

### 1.1 Vào thư mục project

```bash
cd /app/app_widget
```

*(Đổi path nếu project nằm chỗ khác.)*

### 1.2 Build image mới

```bash
docker build --no-cache -f docker/Dockerfile -t haravan-widget:latest .
```

Chờ xong (vài phút). VPS RAM thấp có thể chậm — Dockerfile đã set `NODE_OPTIONS=--max-old-space-size=4096`.

### 1.3 Kiểm tra image vừa build

```bash
docker images haravan-widget
```

Kỳ vọng: `haravan-widget   latest   ...   CREATED` vài phút trước.

---

## Bước 2 — Thay container cũ bằng container mới

```bash
docker stop haravan-widget
docker rm haravan-widget
```

Chạy lại (giữ đúng env + port):

```bash
cd /app/app_widget
docker run -d \
  --name haravan-widget \
  --restart unless-stopped \
  --env-file .env.production \
  -p 127.0.0.1:8090:8090 \
  haravan-widget:latest
```

### Không nhớ cấu hình `docker run` cũ?

Chạy **trước** `docker rm` (lần sau):

```bash
docker inspect haravan-widget --format '{{json .Config.Env}}' | head -c 500
docker inspect haravan-widget --format '{{.HostConfig.PortBindings}}'
```

---

## Bước 3 — Xóa image Docker cũ

Chỉ làm **sau khi** container mới đã `Up` và test OK.

### 3.1 Xem image đang có

```bash
docker images haravan-widget
docker images -f "dangling=true"
```

### 3.2 Xóa layer/image không dùng (khuyến nghị)

```bash
docker image prune -f
```

Xóa các image `<none>` (layer cũ sau mỗi lần build lại `haravan-widget:latest`).

### 3.3 Xóa image cũ theo ID (nếu còn)

```bash
docker rmi <IMAGE_ID_CŨ>
```

Thay `<IMAGE_ID_CŨ>` bằng ID từ `docker images`. **Không** xóa image đang gắn tag `latest` mà container đang chạy.

### 3.4 Dọn mạnh hơn (tùy chọn)

Xóa **mọi** image không được container nào dùng:

```bash
docker image prune -a -f
```

Chỉ chạy khi chắc không có service Docker khác trên VPS cần image cũ.

### 3.5 Dọn cache build Docker (tùy chọn, tiết kiệm disk)

```bash
docker builder prune -f
```

---

## Bước 4 — Kiểm tra sau deploy

```bash
docker ps --format "table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}"
```

Kỳ vọng:

| Cột | Giá trị |
|-----|---------|
| NAMES | `haravan-widget` |
| IMAGE | `haravan-widget:latest` |
| STATUS | `Up` (thời gian mới, không phải “5 days”) |

```bash
curl -s http://127.0.0.1:8090/hook
docker logs --tail=50 haravan-widget
```

`/hook` trả JSON OK (không 502 / connection refused).

### Test trên trình duyệt

| Việc | Kỳ vọng |
|------|---------|
| Mở domain app admin | Trang load, không trắng |
| Đăng nhập Haravan | OAuth OK |
| Lưu thiết lập | Toast thành công |
| UI vẫn giống bản cũ | **Ctrl+F5** (cache trình duyệt) |

### Storefront (shop Haravan)

- Mở trang có widget → block hiển thị, thêm giỏ được.
- `widget-snippet.js`: hard refresh hoặc đợi cache (~5 phút) nếu snippet host trên domain app.

---

## Checklist nhanh (copy-paste)

```bash
cd /app/app_widget
docker build -f docker/Dockerfile -t haravan-widget:latest .
docker stop haravan-widget
docker rm haravan-widget
docker run -d \
  --name haravan-widget \
  --restart unless-stopped \
  --env-file .env.production \
  -p 127.0.0.1:8090:8090 \
  haravan-widget:latest
docker ps --format "table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}"
curl -s http://127.0.0.1:8090/hook
docker image prune -f
docker builder prune -f
```

---

## Lưu ý

- **Nginx** proxy `8090` → không cần reload nginx khi chỉ đổi container.
- Có migration Supabase mới → chạy SQL trong `supabase/migrations/` trên Supabase **trước** hoặc ngay sau deploy.
- `docker build` lỗi OOM: tăng swap VPS, hoặc build image trên máy khác rồi `docker save` / `docker load`.

---

## Tài liệu liên quan

- `bitvite-docs/re-deploy.md` — ghi chú deploy nhanh / troubleshoot image cũ
- `docker/README.md` — hướng dẫn Docker Compose (nếu dùng `docker compose` thay `docker run`)
