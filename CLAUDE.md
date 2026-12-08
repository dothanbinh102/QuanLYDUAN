# THB Careers

Web kết nối **nhà trường – sinh viên thực tập – doanh nghiệp**, đồ án nhóm môn MAN104 (Quản lý dự án). Doanh nghiệp không đăng tin trực tiếp: họ gửi yêu cầu tuyển dụng, nhà trường duyệt và xuất bản bài đăng; sinh viên ứng tuyển, chọn GVHD, nộp báo cáo tuần; nhà trường chốt kết quả.

## Đọc trước khi code
Nghiệp vụ nằm trong `docs/`. Trước khi làm một chức năng, đọc phần liên quan:
- `docs/nghiep-vu.md` – vai trò, ma trận phân quyền (mục 4), luồng F1–F6 (mục 5), 20 quy tắc BR-01..BR-20 (mục 6), 27 yêu cầu FR-01..FR-27 kèm user story Cho–Khi–Thì (mục 7), 15 thực thể dữ liệu và 9 chỉ số dashboard (mục 9), yêu cầu phi chức năng NFR (mục 10), câu hỏi mở và giá trị mặc định (mục 11).
- `docs/trang-thai.md` – state machine của 6 đối tượng: bước chuyển hợp lệ, ai được làm.
- `docs/man-hinh.md` – danh sách màn hình theo người phụ trách, màu sắc và font giao diện, phần dùng chung.

Khi code liên quan một quy tắc, ghi mã quy tắc trong comment hoặc tên test (ví dụ `// BR-08`). Nếu yêu cầu của người dùng mâu thuẫn với `docs/`, hỏi lại trước khi làm, đừng tự đoán.

## Kiến trúc
- `Careers-Portal/` – ReactJS + Vite + React Router + Axios (cổng 5173). Route khai báo trong `AppRoutes`; màn hình chưa làm đang để `<Todo/>`.
- `Careers-Service/` – Node.js + Express + mysql2 + JWT (cổng 5000). Chia module theo vai trò: `auth`, `school`, `student`, `company` (HR + mentor), `lecturer`, `common` (thông báo). Mỗi module có `*.routes.js` + `*.controller.js`.
- CSDL MySQL `thb_careers`. Bảng: users, internship_periods, lecturers, students, companies, job_requests, job_posts, applications, interviews, lecturer_wishes, internships (SYSTEM / EXTERNAL), weekly_reports, evaluations, notifications.
- Tài khoản mẫu (mật khẩu `123456`): truong@thb.edu.vn, sv.binh@thb.edu.vn, hr@fpt-demo.vn, mentor@fpt-demo.vn, gv.an@thb.edu.vn.

Đọc `package.json` và code hiện có trước khi viết; làm theo quy ước đang dùng thay vì thêm thư viện hay cấu trúc mới.

Mã trạng thái đơn ứng tuyển trong code ↔ tài liệu: `SUBMITTED` Đã nộp · `REVIEWING` Đang xét · `INTERVIEW` Mời phỏng vấn · `OFFERED` Trúng tuyển · `ACCEPTED` Đã xác nhận · `REJECTED` Không đạt · `WITHDRAWN` Rút đơn. Tài liệu còn có "SV từ chối", "Đã đóng" (tự đóng khi SV nhận nơi khác) và "Đã nhận việc" (cơ hội Việc làm) – nếu code chưa có mã cho các trạng thái này thì báo người giữ CSDL (Bình) trước khi thêm.

## Quy tắc bắt buộc
1. **Phân quyền ở backend cho mọi API** theo ma trận mục 4 và BR-16: GVHD chỉ thấy SV mình hướng dẫn; doanh nghiệp chỉ thấy đơn và SV liên quan bài của mình; CV chỉ chia sẻ khi SV nộp đơn. Sai quyền trả 403, chưa đăng nhập trả 401.
2. **Trạng thái chỉ đổi qua backend** theo `docs/trang-thai.md`; bước chuyển không hợp lệ trả 409. Mỗi bước chuyển ghi người làm, thời điểm, lý do.
3. **Transaction + khóa** khi: SV xác nhận nơi thực tập (BR-08), duyệt nguyện vọng / phân công GVHD theo hạn mức (BR-10, BR-11) – NFR-08.
4. **Ràng buộc ở CSDL**: mỗi SV chỉ 1 Thực tập trong 1 đợt; mỗi cặp SV – bài đăng chỉ 1 đơn.
5. **Giá trị cấu hình là tham số**, không viết cứng: số đơn tối đa (5), hạn mức GVHD (10), số nguyện vọng (2), trọng số điểm (50/50), hạn phản hồi (3 ngày làm việc), số tuần trễ để cảnh báo (2).
6. Mật khẩu băm bcrypt; access token 15 phút + refresh token; CV mở qua link ký có hạn 15 phút (NFR-01, NFR-02).
7. Giao diện tiếng Việt, responsive từ 360 px, theo màu và font trong `docs/man-hinh.md`.
8. Dữ liệu demo là dữ liệu giả, không dùng thông tin sinh viên thật.

## Nhóm và phạm vi sửa code
| Người | Phụ trách | Phần dùng chung đang giữ |
|---|---|---|
| Toàn (nhóm trưởng) | Màn hình Doanh nghiệp (HR, mentor) và GVHD | Thông báo, email, job báo cáo trễ; GitHub, triển khai |
| Bình | Màn hình Nhà trường | CSDL: ERD, migration, dữ liệu mẫu |
| Hiếu | Màn hình Sinh viên | Đăng nhập, phân quyền, layout; luồng trạng thái đơn ứng tuyển |

Khi làm việc cho một người, chỉ sửa phần của người đó. Nếu cần đổi cấu trúc phần dùng chung của người khác (schema CSDL, middleware phân quyền, layout), dừng lại, nêu thay đổi cần làm để người giữ quyết định. Màn hình cần dữ liệu của người khác thì dùng dữ liệu mẫu trước.

## Cách làm một chức năng
1. Xác định mã FR và các BR liên quan trong `docs/nghiep-vu.md`.
2. Backend trước: model / migration (nếu được phép), API, kiểm tra quyền, state machine.
3. Test: mỗi tiêu chí Cho–Khi–Thì một test, thêm test 401/403 và test bước chuyển trái phép.
4. Frontend: màn hình theo `docs/man-hinh.md`.
5. Tóm tắt cuối: đã làm FR nào, BR nào đã kiểm, còn thiếu gì.
