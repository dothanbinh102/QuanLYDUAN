# Kiểm thử màn hình Doanh nghiệp (HR, mentor) và GVHD – Giai đoạn I

- **Ngày**: 30/12/2026
- **Phạm vi**: FR-04 (đăng ký, hồ sơ), FR-05, 10, 11, 12, 16, 18, 19, 22, 23; BR-01, 13, 14, 15, 16, 20; NFR-04
- **Người làm**: Toàn tự kiểm thử và sửa lỗi. Phần kiểm thử chéo của Hiếu ghi ở mục 3.
- **Môi trường**: CSDL riêng có dữ liệu giả, trình duyệt ở cỡ máy tính và 360 px

## 1. Lỗi đã phát hiện và sửa

| Mã | Màn hình | Lỗi | Cách sửa |
|---|---|---|---|
| I-01 | Đăng ký doanh nghiệp | Chưa có trang đăng ký; HR mới đăng nhập được khi chưa xác minh (BR-20) | Thêm `/register-company`; tài khoản chỉ kích hoạt khi nhà trường xác minh hoặc yêu cầu bổ sung |
| I-02 | Chấm báo cáo cuối, Phiếu đánh giá | API nhận `[]`, `true` rồi lưu thành 0 hoặc 1 điểm | Chỉ nhận số từ 0 đến 10, còn lại trả 400 |
| I-03 | Báo cáo tuần (mentor, GVHD) | Link hoặc chuỗi dài làm trang rộng 1319 px trên màn hình 360 px | Cho ngắt dòng, giới hạn độ rộng cột |
| I-04 | Yêu cầu tuyển dụng, Hồ sơ DN, Lịch phỏng vấn, Nhận xét | Số lượng quá lớn, ngày 30/02, nội dung quá dài, đợt không tồn tại, năm quá xa gây lỗi 500 | Kiểm tra trước, trả 400 nêu rõ trường sai; ô nhập dài tối đa 5000 ký tự |
| I-05 | Thực tập sinh & mentor, Phiếu đánh giá, SV tôi kèm | Cột thời gian trống khi thực tập chưa có ngày riêng | Lấy thời gian của đợt, giống màn hình GVHD |
| I-06 | Ứng viên | Form mời phỏng vấn không ghi đang mời ai | Hiện tên SV và vị trí |
| I-07 | Ứng viên | Chọn nhầm Trúng tuyển / Không đạt là gửi ngay, không đổi lại được | Hỏi xác nhận kèm tên SV |
| I-08 | Ứng viên, Yêu cầu, Phiếu đánh giá, Chấm điểm | Form mở ở đầu trang, bấm nút ở cuối bảng thì không thấy | Tự cuộn tới form |
| I-09 | Ứng viên | Link CV vẫn hiện sau khi hết hạn 15 phút | Sau 14 phút hiện lại nút Xem CV |
| I-10 | Thực tập sinh & mentor | Ô chọn mentor cắt mất tên | Tăng độ rộng ô |
| I-11 | Thực tập sinh & mentor | Mật khẩu mentor chỉ cần 6 ký tự, nơi khác là 8 | Đổi thành 8 (tối đa 72 byte) |
| I-12 | Yêu cầu tuyển dụng | DN bị từ chối hoặc tạm khóa vẫn thấy lời nhắc "Hoàn thiện hồ sơ" | Hiện đúng lý do theo trạng thái |

## 2. Đã kiểm và đạt

- Sai vai trò hoặc sai chủ sở hữu trả 403: HR gọi API của GVHD, mentor gọi API của HR, HR đổi đơn của DN khác, GVHD mở báo cáo của SV người khác (BR-16).
- Danh sách SV trễ báo cáo của GVHD hiện đúng tuần thiếu (US-06).
- Bộ test tự động: 99/99 đạt.

## 3. Kiểm thử chéo của Hiếu

- Hiếu đã báo đạt: gửi yêu cầu tuyển dụng, tải CV, chấm điểm GVHD (trước các sửa đổi ở mục 1).
- Còn chờ: toàn bộ luồng đăng ký doanh nghiệp, email thật, và kiểm lại các mục I-01 đến I-12.
