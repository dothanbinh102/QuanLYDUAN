# Vòng đời trạng thái (state machine)

Mọi bước chuyển trạng thái được kiểm tra ở **backend** (Careers-Service), không để giao diện tự quyết. Bước chuyển không có trong bảng thì API trả lỗi `409 Conflict`. Mỗi lần chuyển ghi lại: ai làm, lúc nào, lý do (nếu có), vào bảng lịch sử trạng thái hoặc nhật ký (NFR-06).

Ký hiệu: **→** là bước chuyển hợp lệ, cột "Ai" là vai trò được phép thực hiện.

## 1. Doanh nghiệp (xác minh) – FR-04, BR-01, BR-18
| Từ | Sang | Ai | Ghi chú |
|---|---|---|---|
| (mới) | Chờ xác minh | HR | Đăng ký hồ sơ |
| Chờ xác minh | Đã xác minh | Nhà trường | Kích hoạt tài khoản HR (BR-20) |
| Chờ xác minh | Cần bổ sung | Nhà trường | Bắt buộc lý do; kích hoạt tài khoản HR để đăng nhập sửa hồ sơ (BR-20) |
| Cần bổ sung | Chờ xác minh | HR | Gửi lại sau khi bổ sung |
| Chờ xác minh | Từ chối | Nhà trường | Bắt buộc lý do |
| Đã xác minh | Tạm khóa | Nhà trường | Bài đang mở → Tạm dừng; đơn và thực tập giữ nguyên |
| Tạm khóa | Đã xác minh | Nhà trường | Mở khóa |

Chỉ DN **Đã xác minh** mới gửi được yêu cầu tuyển dụng.

## 2. Yêu cầu tuyển dụng – FR-05, FR-06, BR-03, BR-04
| Từ | Sang | Ai | Ghi chú |
|---|---|---|---|
| (mới) | Nháp | HR | Lưu nháp được, chưa kiểm tra đủ trường |
| Nháp | Đã gửi | HR | Kiểm tra đủ trường bắt buộc (BR-03) |
| Đã gửi | Đang xem xét | Nhà trường | Khi cán bộ mở xử lý |
| Đang xem xét | Đã duyệt | Nhà trường | Tạo **1 Bài đăng** ở trạng thái Bản nháp |
| Đang xem xét | Cần bổ sung | Nhà trường | Bắt buộc lý do, HR thấy lý do |
| Cần bổ sung | Đã gửi | HR | Sửa rồi gửi lại |
| Đang xem xét | Từ chối | Nhà trường | Bắt buộc lý do (trạng thái cuối) |

## 3. Bài đăng – FR-06, BR-02, BR-05, BR-06
| Từ | Sang | Ai | Ghi chú |
|---|---|---|---|
| (tạo khi duyệt yêu cầu) | Bản nháp | Hệ thống | Nhà trường biên tập tiêu đề, ngành, đợt |
| Bản nháp | Đã xuất bản | Nhà trường | SV đúng đối tượng mới thấy (BR-06) |
| Đã xuất bản | Tạm dừng | Nhà trường / Hệ thống | Hệ thống khi DN bị tạm khóa |
| Tạm dừng | Đã xuất bản | Nhà trường | |
| Đã xuất bản | Đã đóng | Nhà trường / Hệ thống | Tự đóng khi quá hạn nộp hoặc đủ số SV đã xác nhận |

DN không sửa bài trực tiếp, chỉ gửi đề nghị sửa/đóng.

## 4. Đơn ứng tuyển – FR-09, FR-10, FR-12, BR-07, BR-08, BR-17
| Từ | Sang | Ai | Ghi chú |
|---|---|---|---|
| (mới) | Đã nộp | SV | Tối đa 5 đơn đang mở/đợt; 1 đơn cho mỗi cặp SV–bài (ràng buộc unique ở CSDL) |
| Đã nộp | Đang xét | HR | |
| Đang xét | Mời phỏng vấn | HR | Tạo lịch phỏng vấn, kiểm tra trùng giờ của SV (FR-11) |
| Đang xét / Mời phỏng vấn | Trúng tuyển | HR | |
| Đang xét / Mời phỏng vấn | Không đạt | HR | Trạng thái cuối |
| Đã nộp / Đang xét / Mời phỏng vấn | Rút đơn | SV | Chỉ khi chưa có kết quả |
| Trúng tuyển | Đã xác nhận | SV | **Transaction + khóa**: tạo Thực tập; mọi đơn thực tập còn mở của SV → Đã đóng (BR-08, NFR-08) |
| Trúng tuyển | SV từ chối | SV | |
| (mọi trạng thái chưa kết thúc) | Đã đóng | Hệ thống | Khi SV xác nhận nơi khác hoặc bài đóng |

Cơ hội loại **Việc làm**: Trúng tuyển → **Đã nhận việc** (không tạo Thực tập, không GVHD, không báo cáo tuần, không tính BR-08).

Mã lưu trong cột `applications.status` (chốt ngày 18/12/2026, migration `001_application_declined_closed.sql`):

| Trạng thái | Mã | Ai đổi | Ghi chú |
|---|---|---|---|
| Đã nộp | `SUBMITTED` | SV | |
| Đang xét | `REVIEWING` | HR | |
| Mời phỏng vấn | `INTERVIEW` | HR | |
| Trúng tuyển | `OFFERED` | HR | |
| Không đạt | `REJECTED` | HR | cuối |
| Rút đơn | `WITHDRAWN` | SV | cuối; **chỉ** khi SV tự rút |
| Đã xác nhận | `ACCEPTED` | SV | cuối; bài thực tập tạo Thực tập |
| Đã nhận việc | `ACCEPTED` + `job_requests.job_type = 'FULLTIME'` | SV | cuối; **không có mã riêng**, giao diện tự đổi nhãn |
| SV từ chối | `DECLINED` | SV | cuối; API `PATCH /api/student/applications/:id/decline` (lý do không bắt buộc, ghi `audit_logs`, báo HR) |
| Đã đóng | `CLOSED` | Hệ thống | cuối; SV xác nhận nơi khác (BR-08), bài đóng / đủ người (BR-05), Khoa duyệt nơi thực tập ngoài |

Ví dụ bước chuyển trái phép phải test: Không đạt → Đang xét.

## 5. Phân công GVHD của sinh viên – FR-14, FR-15, BR-10, BR-11
| Từ | Sang | Ai | Ghi chú |
|---|---|---|---|
| Chưa có | Đã đăng ký nguyện vọng | SV | Chỉ SV đã có nơi thực tập, còn hạn; tối đa 2 nguyện vọng, không trùng; GVHD hết hạn mức không hiện |
| Đã đăng ký nguyện vọng | Đã phân công | Nhà trường | Duyệt NV1 rồi NV2 theo hạn mức (**transaction**) |
| Chưa có | Đã phân công | Nhà trường | Phân công trực tiếp (từng SV hoặc theo lô) |
| Đã phân công | Đã phân công (đổi GVHD) | Nhà trường | Bắt buộc lý do, lưu lịch sử |

Vượt hạn mức GVHD thì chặn (trừ khi Khoa nâng hạn mức trước).

## 6. Thực tập – FR-16..FR-24, BR-12..BR-15
| Từ | Sang | Ai | Ghi chú |
|---|---|---|---|
| (tạo khi SV xác nhận, hoặc khai báo ngoài hệ thống được duyệt) | Đang thực tập | Hệ thống / Nhà trường | |
| Đang thực tập | Chờ đánh giá | Hệ thống | Hết thời gian thực tập |
| Chờ đánh giá | Đã chốt | Nhà trường | Cần đủ phiếu DN + điểm GVHD; điểm = DN × w1 + GVHD × w2 (tham số, mặc định 50/50) |
| Đã chốt | Chờ đánh giá | Nhà trường | Mở khóa, bắt buộc lý do, ghi nhật ký (BR-15) |
| Đang thực tập | Bỏ dở | Nhà trường | Bắt buộc lý do |

Báo cáo tuần: nộp sau hạn bị đánh dấu **trễ**; job chạy 00:05 hằng ngày; trễ 2 tuần liên tiếp thì báo GVHD và Khoa (BR-12).
