# Thời hạn lưu dữ liệu

| Dữ liệu | App cho xem | DB giữ |
|---|---|---|
| Lịch sử chỉnh sửa block (`widget_block_history`) | **6 tháng** (180 ngày) | **8 tháng** (240 ngày) |
| Sự kiện bấm và thêm giỏ (`widget_events`) | **6 tháng** (180 ngày) | **8 tháng** (240 ngày) |

Hai con số nằm ở `src/shared/constants/plans.ts`: `PLAN_LIMITS.historyDays`, `PLAN_LIMITS.analyticsDays` (xem) và `DATA_RETENTION_DAYS` (giữ).

## Phần "xem"

- Trang Lịch sử: mục "6 tháng qua" là mức xa nhất. Các mức 7, 30, 90 ngày giữ nguyên.
- Tổng quan (hoạt động gần đây) và danh sách người sửa cũng chỉ lấy trong 6 tháng.
- Báo cáo tracking: khoảng "6 tháng" là mức xa nhất. Danh sách sự kiện chỉ lấy trong 180 ngày.

## Phần "giữ" (tự xoá)

- Khi server chạy bằng `npm start`, một việc nền chạy **5 phút sau khi khởi động**, rồi **mỗi 24 giờ**.
- Việc nền gọi hàm SQL `purge_expired_widget_data`, xoá dòng cũ hơn **240 ngày** ở hai bảng trên, mỗi lần tối đa 5000 dòng mỗi bảng, lặp tới khi hết.
- Hàm chỉ cho `service_role` gọi.
- Có nhiều server chạy cùng lúc thì vẫn an toàn (xoá lặp không hỏng gì).
- `npm run dev` không chạy việc xoá này.

## Bật / tắt

| Biến môi trường | Ý nghĩa |
|---|---|
| (không đặt) | Tự xoá bật |
| `DATA_PURGE_ENABLED=false` | Tắt tự xoá. Dữ liệu cũ vẫn bị ẩn khỏi app |

## Chạy tay

Trong Supabase Studio, mục **SQL Editor**:

```sql
select public.purge_expired_widget_data(now() - interval '240 days', 5000);
```

Kết quả là số dòng đã xoá ở mỗi bảng. Chạy lặp tới khi cả hai số nhỏ hơn 5000.

Xoá là **không hoàn lại được**. Sao lưu trước khi chạy tay.

## Migration

`supabase/migrations/20261206000000_widget_data_retention.sql`: tạo hàm xoá và hai chỉ mục theo thời gian (`widget_events_occurred_idx`, `widget_block_history_created_idx`).
