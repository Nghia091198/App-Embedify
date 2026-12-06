---
inclusion: always
---

# Quy trình làm việc — BẮT BUỘC

Dự án: Embedify — app nhúng block sản phẩm cho Haravan. Mọi thay đổi do Kiro tạo ra sẽ được **review trước khi commit**.

## 1. Git — tuyệt đối không tự thao tác

- KHÔNG chạy `git commit`, `git push`, `git merge`, `git rebase`, `git reset`, `git stash`, `git checkout -- <file>`, `git clean`, tạo / xoá branch, tạo tag.
- Chỉ được dùng lệnh git **đọc**: `git status`, `git diff`, `git log`, `git show`.
- Để nguyên mọi thay đổi trong working tree cho người review.
- Nếu task cần thao tác git ghi (vd. tách branch), DỪNG lại và hỏi.

## 2. Không viết comment

- KHÔNG thêm comment mới dưới bất kỳ dạng nào: `//`, `/* */`, JSDoc `/** */`, `{/* */}` trong JSX, `<!-- -->`, `#` trong script.
- Đặt tên biến, hàm, hằng số đủ rõ để không cần comment. Điều kiện lặp lại → hàm có tên (vd. `requiresBlogId(type)`), số có nghĩa → hằng số có tên (vd. `ORPHAN_CHECK_ATTEMPTS`).
- Comment đã có sẵn trong code: giữ nguyên. Chỉ xoá khi xoá luôn đoạn code mà comment đó mô tả.
- Không thêm comment kiểu "TODO", "FIXME", "Kiro:", "AI:", "changed by", "removed", "new".

## 3. Trước khi làm

- Đọc file trước khi sửa. Không đoán nội dung file, không viết lại file từ trí nhớ.
- Chỉ đọc file liên quan đến task; không quét toàn bộ repo khi không cần.
- KHÔNG đọc hoặc ghi `.env`, `.env.*` (kể cả `.env.example`). Cần thêm biến môi trường → ghi vào báo cáo để người review tự thêm.
- KHÔNG tự cài, gỡ, nâng cấp package (`npm install`, `npm uninstall`, `npm update`). Cần thư viện mới → dừng và hỏi.
- Thay đổi lớn (di chuyển nhiều file, đổi luồng đăng nhập, đổi API, đổi hợp đồng bên ngoài — xem `40-hop-dong-va-test.md`): trình bày kế hoạch và chờ đồng ý trước khi sửa.

## 4. Trong khi làm

- Làm đúng phạm vi task. Không "tiện tay" refactor, đổi tên, format lại file không liên quan.
- Không xoá code, file, test khi task không yêu cầu. Code thấy thừa → ghi vào báo cáo, không tự xoá.
- Không tắt rule lint (`eslint-disable`), không dùng `@ts-ignore` / `@ts-expect-error` / `any` để vượt lỗi.
- Không xoá / ghi đè file bằng lệnh shell (rm, del, rd, Remove-Item, rmdir, ghi đè bằng > hay Set-Content).
  Không tạo hàm / alias shell trùng tên lệnh có sẵn. Sửa file bằng công cụ sửa file; xoá file chỉ khi file đó
  đã được commit và không có thay đổi chưa commit, và liệt kê đầy đủ trong báo cáo.
- Trước khi xoá hay di chuyển hàng loạt: chạy git status; còn thay đổi chưa commit ở file sắp động tới thì DỪNG và báo.

## 5. Trước khi báo xong — bắt buộc chạy, phải pass cả 3

```
npm run build
npm test
npm run lint
```

Lệnh nào lỗi → sửa đến khi pass, hoặc dừng và báo rõ lỗi. KHÔNG báo "xong" khi còn lệnh lỗi.

## 6. Báo cáo cho người review (cuối mỗi task)

1. **Tóm tắt** thay đổi (2–4 câu).
2. **Danh sách file**: tạo mới / sửa / xoá, mỗi file 1 dòng nói làm gì.
3. **Kết quả** `build` / `test` / `lint` (số test pass).
4. **Hành vi thay đổi** mà người dùng hoặc shop sẽ thấy (nếu có).
5. **Điểm cần review kỹ** và **điều chưa làm / chưa chắc**.
6. Việc người review cần tự làm (biến môi trường, cài package, cấu hình Haravan…).
