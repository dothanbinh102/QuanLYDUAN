# Màn hình và người phụ trách

UI xem trước (14 màn hình): https://claude.ai/artifact/BtEh7uqdzWaXQzjxAuVBDU — dùng làm tham chiếu bố cục và màu sắc, không phải mã nguồn để copy.

## Phong cách giao diện
- Màu chủ đạo: nền kem `#FAF2E8`, xanh `#6FC7E1` (nút chính, logo, trạng thái). Chữ chính `#13262F`. Chữ trên nền `#6FC7E1` phải dùng màu tối, không dùng chữ trắng.
- Màu phụ: viền `#E4D9CA`, chữ mờ `#4E5F66`, link `#1D6A82`, cảnh báo `#8A3D0F` trên nền `#F7DFC9`, thành công `#24533D` trên nền `#DDEBDD`.
- Font: Be Vietnam Pro (chữ), JetBrains Mono (mã số, ngày giờ).
- Tránh "nhìn như AI": không gradient, không emoji, không thẻ có viền màu bên trái; ưu tiên bảng và đường kẻ mảnh.
- Responsive từ 360 px, toàn bộ giao diện tiếng Việt (NFR-04).

## Bình – Nhà trường (FR-02, 03, 04 xác minh, 06, 13 xác nhận, 14 duyệt, 15, 24, 25)
| Màn hình | Nội dung chính |
|---|---|
| Tổng quan | 9 chỉ số dashboard (xem `nghiep-vu.md` mục 9), việc cần xử lý, xuất Excel, chọn đợt |
| Yêu cầu & bài đăng | Hàng chờ yêu cầu theo trạng thái; duyệt / yêu cầu bổ sung / từ chối; biên tập và xuất bản, tạm dừng, đóng bài |
| Nguyện vọng & GVHD | Duyệt nguyện vọng theo hạn mức, phân công / đổi GVHD, xác nhận nơi thực tập ngoài hệ thống |
| Dữ liệu đợt | Cấu hình đợt, nhập SV từ Excel (báo lỗi từng dòng), xác minh / tạm khóa doanh nghiệp, quản lý tài khoản |
| Chốt kết quả | Bảng điểm, chốt / mở khóa có lý do |

## Hiếu – Sinh viên (FR-07, 08, 09, 11 xem, 12 xác nhận, 13 khai báo, 14 chọn, 17) + phần chung
| Màn hình | Nội dung chính |
|---|---|
| Tìm vị trí | Tìm, lọc bài đúng đối tượng; chi tiết bài; nộp đơn tối đa 3 bước |
| Đơn của tôi | Danh sách đơn và tiến trình trạng thái, rút đơn, lịch phỏng vấn, xác nhận nơi thực tập, khai báo ngoài hệ thống |
| Hồ sơ & GVHD | Hồ sơ, CV PDF ≤ 5 MB, đăng ký 2 nguyện vọng GVHD |
| Thực tập của tôi | Nộp báo cáo tuần, xem trạng thái các tuần, xem điểm sau khi chốt |
| Phần chung | Đăng nhập, phân quyền 4 vai trò, layout + menu theo vai trò, luồng trạng thái đơn ứng tuyển |

## Toàn (nhóm trưởng) – Doanh nghiệp + GVHD (FR-04 đăng ký, 05, 10, 11 đặt lịch, 12 gửi kết quả, 16, 18–23) + phần chung
| Màn hình | Nội dung chính |
|---|---|
| Yêu cầu tuyển dụng (HR) | Hồ sơ DN, tạo / lưu nháp / gửi yêu cầu, theo dõi trạng thái, xem lý do bổ sung |
| Ứng viên (HR) | Xét đơn theo trạng thái, xem CV, đặt lịch phỏng vấn, gửi kết quả |
| Thực tập sinh & mentor | Tạo / khóa tài khoản mentor, mentor xác nhận báo cáo tuần, phiếu đánh giá cuối kỳ |
| Sinh viên hướng dẫn (GVHD) | Danh sách SV của mình, nhận xét báo cáo tuần, chấm báo cáo cuối |
| Phần chung | Thông báo trong app + email, job quét báo cáo trễ, GitHub và triển khai |

## Phần dùng chung – chỉ người giữ được sửa cấu trúc
| Phần | Người giữ |
|---|---|
| CSDL: ERD, migration, dữ liệu mẫu | Bình |
| Đăng nhập, phân quyền, tài khoản, layout và menu theo vai trò | Hiếu |
| Luồng trạng thái đơn ứng tuyển | Hiếu |
| Thông báo, email, job quét báo cáo trễ | Toàn |
| GitHub và triển khai | Toàn |

Kiểm thử chéo: Bình test màn hình Sinh viên, Hiếu test màn hình Doanh nghiệp + GVHD, Toàn test màn hình Nhà trường.
