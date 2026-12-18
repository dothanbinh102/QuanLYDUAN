# Phần của Đỗ Thanh Bình: Màn hình Nhà trường + CSDL

## 1. Cài môi trường (Windows, làm 1 lần)

| Phần mềm | Phiên bản | Cách cài |
|---|---|---|
| Git | 2.x | đã có sẵn trên máy |
| Node.js | LTS (máy này: v26.15) | `winget install --id OpenJS.NodeJS.LTS -e` |
| MySQL Server | 8.4 | `winget install --id Oracle.MySQL -e`, rồi chạy script cấu hình bên dưới |

Bản MSI của MySQL cài qua winget **chưa khởi tạo dữ liệu và chưa tạo service**. Mở PowerShell **Run as administrator**:

```powershell
$base = 'C:\Program Files\MySQL\MySQL Server 8.4'; $root = 'C:\ProgramData\MySQL\MySQL Server 8.4'
New-Item -ItemType Directory -Force $root | Out-Null
@"
[mysqld]
basedir="C:/Program Files/MySQL/MySQL Server 8.4"
datadir="C:/ProgramData/MySQL/MySQL Server 8.4/Data"
port=3306
bind-address=127.0.0.1
character-set-server=utf8mb4
collation-server=utf8mb4_unicode_ci
"@ | Set-Content "$root\my.ini" -Encoding ascii
& "$base\bin\mysqld.exe" --defaults-file="$root\my.ini" --initialize-insecure --console
& "$base\bin\mysqld.exe" --install MySQL84 --defaults-file="$root\my.ini"
Start-Service MySQL84
```

Kết quả: service `MySQL84` tự chạy khi bật máy, chỉ nghe ở 127.0.0.1, user `root` **không mật khẩu** (chỉ dùng cho máy dev).
Muốn đặt mật khẩu: `mysql -u root -e "ALTER USER 'root'@'localhost' IDENTIFIED BY 'matkhau';"` rồi sửa `DB_PASSWORD` trong `Careers-Service/.env`.

## 2. Chạy dự án

```powershell
cd Careers-Service
npm install
copy .env.example .env     # đặt DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true, đổi JWT_SECRET
npm run db:init            # tạo CSDL thb_careers
npm run db:seed            # dữ liệu mẫu (giả lập)
npm run db:migrate         # CSDL đã có dữ liệu: cập nhật lên schema mới (không xóa dữ liệu)
npm test                   # 57 test
npm run dev                # http://localhost:5000
```

Terminal khác:

```powershell
cd Careers-Portal
npm install
npm run dev                # http://localhost:5173
```

Đăng nhập Nhà trường: `truong@thb.edu.vn` / `123456`.
`npm test` tự tạo CSDL riêng `thb_careers_test`, không đụng dữ liệu đang dùng. Máy không có MySQL thì test của Bình tự bỏ qua.

## 3. Đã làm

| FR | Màn hình | API / kiểm tra chính |
|---|---|---|
| FR-02 | Đợt thực tập | tạo/sửa đợt, hạn có nơi thực tập, hạn ĐK GVHD, ngày nộp báo cáo; luồng Nháp → Mở → Đang diễn ra → Đóng (sai bước 409) |
| — | Đợt thực tập (dưới cùng) | bảng `settings`: số đơn tối đa, hạn mức GVHD, số nguyện vọng, trọng số 50/50, điểm đạt, hạn phản hồi, số tuần trễ (quy tắc 5) |
| FR-03 | Sinh viên | nhập file CSV từ Excel, báo lỗi **từng dòng**, có lỗi thì không nhập dòng nào; cờ Đủ điều kiện / Năm cuối; tạo tài khoản SV (mật khẩu ban đầu = MSSV) |
| FR-04 | Doanh nghiệp | Xác minh (kích hoạt HR, BR-20), Yêu cầu bổ sung / Từ chối (bắt buộc lý do), Tạm khóa → bài đang mở thành Tạm dừng (BR-18), Mở khóa |
| FR-06 | Yêu cầu & bài đăng | Đã gửi → Đang xem xét → Đã duyệt / Cần bổ sung / Từ chối; duyệt tạo Bài đăng **Bản nháp**; biên tập tiêu đề, ngành, đợt; xuất bản (bắt gắn ngành + đợt, BR-06), tạm dừng, đóng; tự đóng khi quá hạn / đủ người (BR-05); cảnh báo quá hạn phản hồi (BR-04) |
| FR-13 | Nơi thực tập & GVHD | xác nhận / từ chối khai báo ngoài hệ thống (lý do bắt buộc) |
| FR-14 | Nơi thực tập & GVHD → Nguyện vọng | duyệt NV1 rồi NV2 theo hạn mức trong **transaction + khóa**; chỉ duyệt sau hạn đăng ký |
| FR-15 | Nơi thực tập & GVHD | phân công từng SV / theo lô (tất cả hoặc không), đổi GVHD bắt buộc lý do, chặn vượt hạn mức, nâng hạn mức; test 2 thao tác đồng thời (NFR-08) |
| FR-24 | Chốt kết quả | điểm = DN × w1 + GVHD × w2, thiếu điểm thì chặn và nêu phần thiếu; đã chốt thì khóa; mở khóa bắt buộc lý do; xem nhật ký |
| FR-25 | Tổng quan | 9 chỉ số (mẫu số 0 hiện "—"), lọc theo đợt, việc cần xử lý, xuất Excel (CSV) DS sinh viên và kết quả |
| BR-20 | Tài khoản | tạo GVHD, khóa (bắt buộc lý do) / mở mọi tài khoản, không tự khóa mình |
| F (đơn ứng tuyển) | Đơn của tôi (SV) | chốt mã `DECLINED` (SV từ chối), `CLOSED` (Đã đóng); "Đã nhận việc" = `ACCEPTED` + `FULLTIME`; API + nút **Từ chối offer**; migration 001; test 401/403/404/409 |

CSDL (phần Bình giữ), file `Careers-Service/database/schema.sql`:
- Trạng thái đủ theo `docs/trang-thai.md` cho doanh nghiệp, yêu cầu, bài đăng, thực tập.
- `job_posts.is_open` giờ là cột sinh tự động từ `status`, nên code cũ `WHERE is_open = 1` của Hiếu vẫn chạy.
- Ràng buộc CSDL **mỗi SV chỉ 1 thực tập còn hiệu lực trong 1 đợt** (BR-08) bằng cột sinh `active_key` + unique.
- Bảng `audit_logs` (NFR-06) ghi ai, lúc nào, từ/sang trạng thái, lý do.
- `seed.js` có dữ liệu giả cho mọi màn hình: 2 đợt, 3 GVHD, 8 SV, 4 DN ở nhiều trạng thái, 2 nguyện vọng, 1 khai báo ngoài, 3 SV chờ chốt điểm.

## 4. Còn thiếu / giới hạn

- **Excel**: chưa đọc trực tiếp `.xlsx` vì CLAUDE.md dặn không tự thêm thư viện. Hiện Khoa phải "Save As → CSV UTF-8". Muốn đọc `.xlsx` thì nhóm quyết định thêm SheetJS (`xlsx`). Xuất báo cáo cũng là CSV (Excel mở được, đúng tiếng Việt).
- Dashboard mới lọc theo đợt; lọc theo ngành có ở API (`?major=`) nhưng chưa có ô chọn; chưa lọc theo DN / GVHD.
- Hạn mức GVHD đang là 1 số cho mỗi GV (`lecturers.max_students`), số SV đếm theo từng đợt. Chưa có bảng hạn mức riêng cho từng đợt.
- "Tỷ lệ nộp báo cáo đúng hạn" đang chia cho số báo cáo **đã nộp**, chưa tính báo cáo phải nộp mà SV không nộp (cần job của Toàn).
- Chưa có Swagger (NFR-07).

## 5. Cần báo cho người giữ phần khác (Bình không tự sửa)

**Hiếu (Sinh viên, đăng nhập, trạng thái đơn):**
1. `student.listPosts` chưa lọc BR-06. Nay đã có `job_posts.major`, `job_posts.period_id`, `students.is_final_year` để lọc.
2. ~~Thiếu mã đơn "Đã đóng"~~ → **Đã chốt (18/12/2026)**: thêm `CLOSED` (Đã đóng) và `DECLINED` (SV từ chối); mọi chỗ hệ thống tự đóng đơn đã đổi từ `WITHDRAWN` sang `CLOSED`, `WITHDRAWN` chỉ còn cho SV tự rút. "Đã nhận việc" giữ `ACCEPTED` + `FULLTIME`. Hiếu xem lại `student.controller.js` (hàm `declineOffer`, `acceptOffer`) và `MyApplicationsPage.jsx`.
3. `ui.jsx` (`Badge`) chưa có nhãn cho mã mới: `NEED_INFO`, `DRAFT`, `PENDING_EVAL`, `FINALIZED`, `DROPPED`, `SUSPENDED`. Màn hình Nhà trường dùng nhãn riêng trong `pages/school/common.jsx`.
4. `registerCompany` vẫn tạo HR `is_active = 1`. Theo BR-20 nên để 0; Khoa bấm Xác minh sẽ tự kích hoạt.
5. API đăng ký nguyện vọng: ghi vào `lecturer_wishes (student_id, lecturer_id, priority)`, unique theo (SV, thứ tự) và (SV, GV).

**Toàn (Doanh nghiệp, GVHD, job):**
1. `job_requests.status` mặc định nay là `SUBMITTED` (trước là `PENDING`), có thêm `DRAFT`, `REVIEWING`, `NEED_INFO`. HR cần API "gửi lại" `NEED_INFO → SUBMITTED` và có thể lưu `DRAFT`.
2. Lý do xác minh DN nằm ở `companies.verify_note`; lý do yêu cầu ở `job_requests.review_note`.
3. `weekly_reports.is_late` đã có cho job BR-12. Job hằng ngày có thể gọi `autoClosePosts()` và `autoEndInternships()` trong `school.service.js`.
4. Đơn có thêm mã `DECLINED` / `CLOSED`. Đã sửa 1 dòng trong `company.controller.js` (kiểm tra trùng giờ phỏng vấn bỏ qua đơn `DECLINED`/`CLOSED`). Màn hình Ứng viên hiện nhãn "SV từ chối" / "Đã đóng" qua `Badge`; HR nhận thông báo khi SV từ chối offer.
