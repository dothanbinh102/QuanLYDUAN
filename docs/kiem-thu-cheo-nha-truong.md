# Báo cáo kiểm thử chéo màn hình Nhà trường & rà soát Giai đoạn I

- **Giai đoạn**: I – Tích hợp & kiểm thử chéo (26–30/12/2026)
- **Phạm vi kiểm thử chéo**: Toàn bộ 8 màn hình và API Nhà trường (FR-02, 03, 04, 06, 13, 14, 15, 24, 25; BR-01..20; NFR-01, 04, 06, 08)
- **Phạm vi sửa lỗi phát sinh**: Phần Doanh nghiệp (HR, Mentor), GVHD, Thông báo / Email / Job báo cáo trễ, và cài đặt CI GitHub Actions (COM-06)

## 1. Kết quả kiểm thử chéo màn hình Nhà trường

| STT | Màn hình | FR / BR kiểm tra | Kết quả | Ghi chú / Lỗi phát hiện |
|---|---|---|---|---|
| 1 | Tổng quan (`SchoolDashboard`) | FR-25, BR-04, BR-09 | Đạt sau khi sửa | Phát hiện **NT-03**: thiếu bộ lọc theo ngành (`major`) trên UI và chỉ số G2 chưa xét `job_posts.period_id` khi `job_requests.period_id` là `NULL`. Đã sửa. |
| 2 | Đợt thực tập (`PeriodsPage`) | FR-02, quy tắc 5 (settings) | Đạt | Kiểm tra đủ luồng `DRAFT → OPEN → RUNNING → CLOSED`, chặn sửa đợt đã đóng, kiểm tra tổng trọng số = 100. |
| 3 | Sinh viên (`StudentsPage`) | FR-03, BR-06, BR-20 | Đạt | Kiểm tra import CSV lỗi từng dòng (không nhập dòng nào khi có lỗi), trùng MSSV/email trong file và trong DB, lọc theo đợt và từ khóa. |
| 4 | Doanh nghiệp (`CompaniesPage`) | FR-04, BR-01, BR-18, BR-20 | Đạt sau khi sửa | Phát hiện **NT-05b**: link `Website` thiếu chuẩn hóa giao thức (`https://`) và chưa chặn URL nguy hiểm (`javascript:`). Đã sửa. |
| 5 | Yêu cầu & bài đăng (`JobRequestsPage`) | FR-06, BR-02..06 | Đạt sau khi sửa | Phát hiện **NT-01** (chưa hiển thị `Mô tả`, `Hình thức`, `Người liên hệ` của Migration 002; duyệt yêu cầu bỏ sót `description`) và **NT-05** (`updatePost` cho xóa trắng `major`/`periodId` trên bài thực tập đang xuất bản). Đã sửa. |
| 6 | Nơi thực tập & GVHD (`InternshipsPage`) | FR-13, 14, 15, BR-08, 10, 11, 19, NFR-08 | Đạt sau khi sửa | Phát hiện **NT-02**: xác nhận nơi thực tập ngoài chưa đóng đơn thực tập ở trạng thái `OFFERED` (mới đóng `SUBMITTED/REVIEWING/INTERVIEW`). Đã sửa khớp BR-08 và giữ nguyên đơn `FULLTIME` (BR-17). |
| 7 | Chốt kết quả (`ResultsPage`) | FR-24, BR-14, BR-15, NFR-04, NFR-06 | Đạt sau khi sửa | Phát hiện **NT-04**: mở khóa kết quả chưa đặt lại `final_score = NULL`; bảng nhật ký chưa bọc `.table-wrap` cho màn hình 360 px. Đã sửa. |
| 8 | Tài khoản (`AccountsPage`) | BR-20, NFR-01 | Đạt | Kiểm tra tạo GVHD, khóa tài khoản bắt buộc lý do, không tự khóa mình, tài khoản khóa không đăng nhập được. |

## 2. Lỗi phát sinh đã sửa ở phần Doanh nghiệp, GVHD và Thông báo

| Mã | Module | Mô tả lỗi | Cách sửa |
|---|---|---|---|
| DN-01 | Doanh nghiệp (`CompanyRequestsPage`) | US-01 / BR-01: Doanh nghiệp chưa xác minh mở form tạo yêu cầu nhưng nút **Gửi** chưa bị khóa và chưa có lời nhắc hoàn thiện hồ sơ. | Tải trạng thái hồ sơ DN, hiển thị lời nhắc kèm link tới `/company/profile` và khóa nút **Gửi / Gửi lại** (vẫn cho **Lưu nháp**). |
| DN-02 | Doanh nghiệp (`company.controller`, `ApplicantsPage`, `InterviewsPage`, `CompanyRequestsPage`) | FR-26 / BR-17: API `applicants` và `interviews` thiếu `job_type`; đơn `ACCEPTED` của vị trí `FULLTIME` hiển thị "Đã xác nhận" thay vì "Đã nhận việc"; thiếu cột loại cơ hội. | Bổ sung `jr.job_type` và `COALESCE(jp.title, jr.title)`, dùng `appBadge` hiển thị `HIRED` ("Đã nhận việc") cho `FULLTIME` và hiện loại cơ hội. |
| DN-03 | Doanh nghiệp (`company.controller`) | FR-11: Kiểm tra trùng giờ phỏng vấn chưa loại trừ đơn đã kết thúc phỏng vấn (`OFFERED`, `ACCEPTED`), gây chặn nhầm lịch mới cùng khung giờ. | Loại trừ `'OFFERED', 'ACCEPTED'` khỏi truy vấn trùng lịch. |
| DN-04 | Doanh nghiệp (`company.controller`) | FR-04: `updateProfile` chưa kiểm tra độ dài `name` (200), `address` (255), `website` (150), dễ phát sinh lỗi 500 `ER_DATA_TOO_LONG`. | Kiểm tra độ dài ở backend và trả 400 rõ ràng. |
| DN-05 | Mentor (`MentorReportsPage`) | Ghi chú `notes[r.id]` không được xóa sau khi xác nhận báo cáo tuần. | Dọn sạch `notes[r.id]` sau khi xác nhận thành công. |
| GV-01 | GVHD (`LecturerReportsPage`) | Hủy chỉnh sửa nhận xét không xóa bản nháp `drafts[r.id]`, mở lại vẫn hiện nội dung đã hủy. | Xóa `drafts[r.id]` khi bấm Hủy và sau khi lưu thành công. |
| TB-01 | Job báo cáo trễ (`dailyJob.js`) | BR-12: Khi SV nộp trễ (`is_late = 1`) 2 tuần liên tiếp trước giờ quét (không còn tuần thiếu), job bỏ qua và không cảnh báo GVHD/Khoa. | Bổ sung phát hiện chuỗi tuần nộp trễ liên tiếp đủ ngưỡng `late_weeks_alert`, báo GVHD & Khoa (không báo nhầm "chưa nộp" cho SV), ghi `audit_logs` chống gửi trùng. |
| TB-02 | Thông báo & Email (`NotificationsPage`, `notifications.css`, `notification.routes`, `mailer`) | Chưa phát `NOTIFICATIONS_CHANGED` ngay khi mở thông báo có link; CSS `.noti.unread` dùng viền trái 4px trái `docs/man-hinh.md`; chưa giới hạn `link` 255 ký tự và chuẩn hóa URL khi gửi mail. | Phát sự kiện ngay khi đọc, bỏ viền trái 4px, cắt `link` tối đa 255 ký tự và chuẩn hóa URL trong `buildMail`. |

## 3. Lưu ý liên module (chưa tự sửa phần dùng chung của Hiếu)

- `Careers-Service/src/modules/auth/auth.controller.js` (`registerCompany`): hiện vẫn tạo tài khoản HR với `is_active = 1`. Theo BR-20 nên để `is_active = 0` và chỉ kích hoạt khi Nhà trường bấm Xác minh (để Hiếu rà soát cùng luồng đăng ký DN).

## 4. CI & Tự động chạy test (COM-06)

- Đã cấu hình `.github/workflows/ci.yml` chạy tự động trên mọi `push` và `pull_request` vào `main`:
  - Khởi chạy dịch vụ **MySQL 8.4**, kiểm tra `db:init`, `db:migrate`, `db:seed`, và chạy toàn bộ bộ test tích hợp `npm test` trong `Careers-Service` (không bỏ qua test CSDL).
  - Kiểm tra build giao diện `npm run build` trong `Careers-Portal`.
  - Khi thất bại, tạo báo cáo cảnh báo theo **COM-06** (mã commit, thời điểm, liên kết nhật ký) trên GitHub Actions Summary và hỗ trợ đẩy webhook tự động nếu cấu hình secret `CI_ALERT_WEBHOOK`.
- Đã chuẩn hóa mốc ngày trong `tests/school.test.js` theo `CURRENT_DATE()` để CI chạy ổn định ở mọi thời điểm.
