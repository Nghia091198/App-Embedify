# Refactor & dọn dẹp trước release

Mục tiêu: source dễ đọc, không còn file thừa, migration gọn — rồi mới sang phase sao lưu và release.
Nguyên tắc: **không đổi hành vi**, không đổi hợp đồng bên ngoài (`40-hop-dong-va-test.md`), mỗi phase một lượt review riêng, `npm run build && npm test && npm run lint` pass sau mỗi phase.

Tình trạng lúc lập kế hoạch (06/12/2026): working tree có ~310 thay đổi chưa commit (210 file mới, 72 sửa, 29 xoá).

---

## R0 — Mốc quay lại (người review tự làm, Kiro không commit)

1. `.gitignore` đang **tự bỏ qua chính nó** (dòng `.gitignore`) nên không được theo dõi: clone mới sẽ không có quy tắc ignore, dễ lỡ commit `.env*`. Xoá dòng đó, rồi commit `.gitignore`.
2. Quyết định có commit `.kiro/steering/` (quy tắc cho Kiro) hay không — khuyên **có**.
3. `npm run build && npm test && npm run lint`, rồi commit toàn bộ thay đổi hiện tại theo nhóm (redesign admin, gói & dùng thử, tracking phase 1 + báo cáo, supabase local). Đây là mốc để quay lại nếu refactor hỏng.

---

## R1 — Xoá code chết

Mỗi file: Kiro kiểm lại bằng tìm import (`scripts/audit-exports.mjs <thư mục>` + tìm theo tên) và `tsc` trước khi xoá; xoá cả test của nó.

| File | Lý do |
|---|---|
| `src/client/components/dashboard/DashboardStats.tsx` | Không còn ai import (đã thay bằng `tracking/TrackingStatCards`) |
| `src/shared/lib/haravanImageUrl.ts` | Không ai import |
| `src/shared/lib/historyActionStyle.ts` | Không ai import |
| `src/client/hooks/useDialogFocus.ts` + test | Chỉ test dùng (component dùng nó là `PlanLimitDialog` đã bỏ) |
| `src/storefront/*.ts` (3 file) + `tests/storefront/storefrontIframeMount|widgetFrameHeight|widgetSnippetEmbedResolve.test.ts` | Bản sao logic của `public/widget-snippet.js`, snippet không dùng → test đang kiểm bản sao, không kiểm code thật. **Trước khi xoá**: chuyển các assertion còn giá trị sang test nạp chính snippet bằng `tests/storefront/snippetTracking/snippetHarness.ts` (giống test tracking). Không xoá assertion mà không có test thay thế. |

**Giữ**: `src/server/scripts/resubscribeAllShops.ts` (lệnh `npm run resubscribe-shops`, cần khi bật billing), `scripts/audit-exports.mjs`.

**Không làm ở đây**: gỡ Express (`hono/expressBridge.ts`, auth/webhook còn chạy Express) — để sau release.

---

## R2 — Dọn migration & SQL

Nguồn chuẩn duy nhất: `supabase/migrations/`. Lịch sử cũ đã nằm trong git.

1. Xoá thư mục `sql/` (bản sao tay của migration).
2. Xoá `supabase/migrations_archive/` (đã gộp vào `20261204000000_baseline.sql`). Sửa `docs/RUN-LOCAL.md` và mọi test còn trỏ tới hai thư mục này.
3. Xoá `scripts/supabase-widget-blocks-add-grid-gap-px.sql`.
4. **Không** gộp các migration sau baseline vào baseline: production chưa chạy chúng. Ghi danh sách migration còn phải chạy trên production vào mục "Release" cuối file này (hiện: `20261205000000_widget_events_summary.sql`, cộng migration của tracking phase 2 nếu có).
5. Kiểm `supabase db reset` ở máy chạy sạch sau khi dọn.

---

## R3 — Tách kiểu, hằng số và dữ liệu hiển thị

Hiện `src/shared/constants/recommendedThemes.ts` vừa khai interface vừa chứa dữ liệu & câu chữ hiển thị; `plans.ts` có interface; `widgetDefaults.ts` (hằng số) lại nằm trong `shared/lib`. Quy ước mới:

| Thư mục | Chứa | Không chứa |
|---|---|---|
| `src/shared/constants/` | Giá trị nghiệp vụ dạng `as const` + type suy ra từ chính nó (enum, giới hạn, route, mã lỗi, hợp đồng) | interface viết tay, dữ liệu hiển thị, câu chữ dài |
| `src/shared/types/` | interface / type dùng chung client + server | giá trị |
| `src/client/types/` (mới) | interface chỉ client dùng | giá trị |
| `src/client/content/` (mới) | Dữ liệu hiển thị & câu chữ tiếng Việt chỉ client dùng (danh sách theme khuyên dùng, quyền lợi gói, tính năng ở trang Về, link app) | logic |

Việc cụ thể:
- `recommendedThemes.ts` → interface sang `src/client/types/content.ts`, dữ liệu sang `src/client/content/recommendedThemes.ts`.
- `appListing.ts` (chỉ client dùng) → `src/client/content/links.ts`.
- `src/client/lib/planBenefits.ts`, `src/client/components/about/aboutFeatures.ts` → `src/client/content/`.
- `plans.ts`: interface (`PlanLimits`…) sang `src/shared/types/plan.ts`; giá trị giữ ở constants.
- `src/shared/lib/widgetDefaults.ts` → `src/shared/constants/widgetDefaults.ts`.
- Rà nốt các file còn lại trong `shared/constants` theo bảng trên; file nào có interface viết tay thì tách tương tự.
- `trackingLabels.ts` dùng cả client (bảng) lẫn server (CSV) → giữ ở `shared/lib`.
- Cập nhật mục "Project Structure" trong `CLAUDE.md` và `.kiro/steering/10-cau-truc.md` cho hai thư mục mới.

---

## R4 — `src/client/lib` (cấu trúc cũ) → `utils/` + `services/`

`CLAUDE.md` đã quy định code mới vào `services/` hoặc `utils/`; `client/lib` còn 30 file.

- `apiClient.ts` → `src/client/services/apiClient.ts`; sửa dòng "Gọi API từ client" trong `CLAUDE.md`.
- `appVersion.ts` → `src/client/content/appInfo.ts` (thông tin hiển thị).
- `cn.ts` và các hàm thuần còn lại → `src/client/utils/`.
- Test chuyển theo: `tests/client/lib/*` → `tests/client/utils/*` (giữ nguyên assertion).
- Thuần di chuyển + sửa import, **không sửa nội dung hàm**. Làm thành một lượt riêng để diff chỉ là đổi đường dẫn.
- Nếu sát ngày release: R4 có thể để sau release (không ảnh hưởng hành vi). R1–R3, R5 nên xong trước.

---

## R5 — Thư mục gốc & tài liệu

| Hiện có | Xử lý |
|---|---|
| `scripts/restructure-src.mjs`, `move-modules.mjs`, `move-tests-to-root.mjs`, `scripts/moves/`, `restructure-report.json` + lệnh `npm run restructure` | Xoá (script dùng một lần cho đợt tái cấu trúc cũ) |
| `database/` (trống) | Xoá; bỏ dòng `database` trong `.gitignore` |
| `rule_config.md` | Xoá (đã sai so với code: ghi 5 block / 15 sản phẩm, nguồn chuẩn là `widgetDefaults`) |
| `bitvite-docs/*.md` | **Giữ nguyên** — gắn với quy trình deploy production hiện tại |
| `google-apps-script/supabase-keepalive/` | **Giữ nguyên** — đang chạy cho production (giữ Supabase không bị tạm dừng) |
| `scripts/backup-db.sh` | Chuyển sang `ops/backup/backup-db.sh` (phase sao lưu sẽ dùng) |
| `.gitignore` | Bỏ các dòng lạ / không còn dùng (`cursor`, `.mdc`, `scripts/restructure-report.json`, `database`) sau khi xác nhận |

`ops/` = việc chạy ngoài app do repo quản lý (hiện: sao lưu). `bitvite-docs/` và `google-apps-script/` không đụng tới vì gắn với production đang chạy.

---

## R6 — Kiểm tra cuối

- `tests/` khớp đường dẫn `src/` sau R3–R4 (không còn test cho file đã xoá, không file test mồ côi).
- `scripts/audit-exports.mjs` cho `src/shared`, `src/client`, `src/server`: không còn export không ai dùng (trừ hợp đồng / entry).
- `npm run build && npm test && npm run lint`, `npx supabase db reset` sạch.

---

## Sau release (không làm bây giờ)

- R4 (dời `src/client/lib` → `utils/` + `services/`).
- Bỏ chữ `export` ở hằng / type / hàm chỉ dùng trong chính file (kết quả `audit-exports` ở R6; R6b đã xác nhận 8 hàm: `getBlockHistoryActionPhrase`, `normalizePlainForCompare`, `sliderNeedsOverflowNav`, `monthOf`, `contentOptionValue`, `apiDebugSnapshot`, `labelsFromSnapshots`, `configUpdateSchema`). Không đụng nhóm `WG_*` / `mergeBodyForHaravan.ts`.
- Gỡ Express: chuyển auth, webhook sang Hono, xoá `expressBridge.ts`, `express`, `cookie-parser`, `@types/express`.
- Tách `public/widget-snippet.js` (~2.300 dòng) thành module có build, giữ nguyên URL.
- Bỏ `wgCleanupLegacyBodyPreloadIframes` trong snippet: điều kiện tìm `position:fixed` / `left:-9999` không bao giờ khớp (trình duyệt chuẩn hoá `cssText` có dấu cách) và snippet hiện tại không còn tạo iframe preload kiểu cũ → code chết (phát hiện ở R1).
- Tracking phase 3 (lượt xem, dọn dữ liệu > 6 tháng).

---

## Release — việc phải làm trên production (cập nhật dần)

1. Chạy sao lưu (phase sao lưu).
2. Chạy migration chưa có trên production, theo thứ tự:
   - `20261205000000_widget_events_summary.sql`
   - `20261205120000_widget_events_method_cart_event.sql`
   - `20261206000000_widget_data_retention.sql`
3. Deploy container mới.
4. Bật `TRACKING_ENABLED` trước, theo dõi vài ngày; bật `BILLING_ENABLED` khi sẵn sàng thu phí.
