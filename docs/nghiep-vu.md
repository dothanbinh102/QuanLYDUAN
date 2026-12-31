# THB Careers – Đặc tả nghiệp vụ (BA)

> Bản xuất từ BA plan của nhóm (mục 1–12). Đây là nguồn sự thật về nghiệp vụ. Phân công đã cập nhật: Bình = Nhà trường, Hiếu = Sinh viên, Toàn (nhóm trưởng) = Doanh nghiệp + GVHD.



## 1. Tóm tắt điều hành

InternConnect là kênh tuyển dụng **do nhà trường bảo chứng**. Doanh nghiệp không đăng tin trực tiếp mà gửi yêu cầu, nhà trường xác minh rồi xuất bản bài. Sinh viên ứng tuyển thực tập hoặc việc làm qua bài của trường; GVHD theo dõi và đánh giá; nhà trường chốt kết quả và thống kê. Phạm vi vừa sức 3 người trong một học kỳ khoảng 15 tuần (giả định, cần khớp với lịch học phần).

Năm quyết định BA đề xuất, nhóm trưởng cần duyệt:

1. **Nhà trường là người xuất bản duy nhất.** Doanh nghiệp gửi *Yêu cầu tuyển dụng*; Khoa xét duyệt, biên tập và xuất bản thành *Bài đăng*.
2. **Hai loại cơ hội, một luồng ứng tuyển.** Thực tập và Việc làm chính thức dùng chung tìm kiếm, ứng tuyển, phỏng vấn, kết quả. Chỉ Thực tập đi tiếp sang GVHD, báo cáo tuần và chấm điểm.
3. **GVHD theo nguyện vọng, còn lại nhà trường xếp.** Sinh viên chọn tối đa 2 nguyện vọng; Khoa duyệt theo hạn mức từng GVHD, sinh viên còn lại do Khoa phân công.
4. **Điểm thực tập do nhà trường chốt từ 2 nguồn:** GVHD (báo cáo tuần + báo cáo cuối) và phiếu đánh giá của doanh nghiệp, theo trọng số của Khoa.
5. **Chia việc theo màn hình:** Bình làm màn hình Nhà trường, Hiếu màn hình Sinh viên, Toàn màn hình Doanh nghiệp và GVHD. Việc làm chính thức là hạng mục đầu tiên bị cắt nếu trễ (mục 12).

Sau 3 vòng rà soát (vòng 3 theo góp ý bên ngoài), tài liệu đạt 9,25/10 theo rubric ở mục 15.

## 2. Bài toán và giá trị

Vấn đề cốt lõi là **thiếu một bên đáng tin đứng giữa**. Sinh viên khó phân biệt tin tuyển dụng thật với tin kém chất lượng, doanh nghiệp khó tiếp cận đúng sinh viên của trường, còn nhà trường không nắm được sinh viên đang ở đâu và học được gì. Khác với trang tuyển dụng mở, InternConnect là kênh khép kín: mọi doanh nghiệp và bài đăng đều qua tay nhà trường.

| Bên | Khó khăn hiện tại | InternConnect giải quyết bằng | Mục tiêu |
| --- | --- | --- | --- |
| Sinh viên | Tin tuyển dụng trôi nổi trên mạng xã hội, khó kiểm chứng; không biết hồ sơ đang ở bước nào; tự xoay xở tìm GVHD | Bài đăng do trường xác minh; theo dõi trạng thái đơn; chọn GVHD ngay trên hệ thống | G1, G3 |
| Doanh nghiệp | Khó tiếp cận đúng ngành; đăng tin nhiều kênh; mỗi trường một mẫu đánh giá | Một kênh chính thức, trường biên tập bài và gắn đúng ngành; mẫu đánh giá thống nhất | G2 |
| GVHD | Nhận báo cáo qua email/Zalo; phát hiện muộn sinh viên bỏ dở | Danh sách SV kèm tình trạng báo cáo; cảnh báo trễ hạn | G4 |
| Nhà trường | Tổng hợp Excel thủ công; không biết tỷ lệ có nơi thực tập, có việc làm; khó kiểm soát doanh nghiệp | Xác minh doanh nghiệp; dashboard tỷ lệ; xuất báo cáo | G1, G5 |

Các khó khăn trên là giả thuyết của nhóm. Tuần đầu tiên cần kiểm chứng bằng khảo sát ngắn với cả 4 nhóm (mục 13).

## 3. Mục tiêu và phạm vi

Mỗi mục tiêu có một con số kiểm chứng được trong demo hoặc UAT. G1–G5 đo giá trị sản phẩm, P1–P3 đo việc quản lý dự án.

| Mã | Mục tiêu | Chỉ số đo | Ngưỡng đạt |
| --- | --- | --- | --- |
| G1 | Bài đăng uy tín | % bài đăng hiển thị có doanh nghiệp đã xác minh và được Khoa duyệt | 100% |
| G2 | Kết nối nhanh | Thời gian từ lúc doanh nghiệp gửi yêu cầu đến khi bài được xuất bản (theo log) | ≤ 3 ngày làm việc |
| G3 | Không sinh viên nào thiếu GVHD | % SV có nơi thực tập đã được gán GVHD trước ngày bắt đầu thực tập | 100% |
| G4 | GVHD theo dõi kịp thời | Thời gian từ hạn nộp báo cáo tuần đến khi cảnh báo trễ xuất hiện (job quét hằng ngày, BR-12) | ≤ 24 giờ |
| G5 | Số liệu đáng tin | Độ khớp của dashboard với bảng tính tay trên dữ liệu mẫu | 100% |
| P1 | Đúng hạn | Bản demo đủ Must + Should sẵn sàng | Trước tuần 15 của học kỳ |
| P2 | Đúng cam kết | % story cam kết hoàn thành trong mỗi sprint | ≥ 80% |
| P3 | Đúng chất lượng | Kịch bản UAT Must đạt; lỗi Critical còn mở | ≥ 90%; 0 lỗi |

Phạm vi theo MoSCoW. Việc làm chính thức ở mức Should vì nó dùng lại gần hết luồng ứng tuyển (chỉ thêm một loại cơ hội và một trạng thái kết thúc), nhưng giá trị chính của đề tài vẫn là quản lý thực tập.

| Mức | Chức năng |
| --- | --- |
| Must | Đăng nhập, phân quyền 4 vai trò; đợt thực tập, nhập SV từ Excel; hồ sơ và xác minh doanh nghiệp; yêu cầu tuyển dụng → Khoa duyệt, biên tập, xuất bản bài đăng; hồ sơ/CV, ứng tuyển, xét duyệt, kết quả, xác nhận nơi thực tập; nguyện vọng GVHD, Khoa duyệt theo hạn mức và phân công phần còn lại; báo cáo tuần, xác nhận của mentor, nhận xét GVHD; phiếu đánh giá doanh nghiệp, chấm báo cáo cuối, tổng hợp điểm, chốt kết quả; dashboard chỉ số |
| Should | Việc làm chính thức (loại cơ hội thứ hai, kết thúc ở “Đã nhận việc”); lịch phỏng vấn kiểm tra trùng giờ; thông báo trong ứng dụng và email; cảnh báo trễ báo cáo; xuất Excel; khai báo nơi thực tập ngoài hệ thống |
| Could | Sinh viên đánh giá doanh nghiệp sau thực tập; GVHD xác nhận nhận hướng dẫn; biểu đồ so sánh giữa các đợt; lọc ứng viên nâng cao; mẫu phiếu đánh giá tùy chỉnh |
| Won’t (đợt này) | AI gợi ý việc làm, chat realtime, chấm công GPS, tích hợp trực tiếp hệ thống đào tạo của trường, ứng dụng di động riêng, tài khoản cựu sinh viên |

## 4. Vai trò người dùng và phân quyền

Hệ thống có 4 vai trò, trong đó doanh nghiệp tách thành 2 loại người dùng: người tuyển dụng (HR) và người hướng dẫn tại doanh nghiệp (mentor). Tài khoản mentor do HR của chính doanh nghiệp đó tạo (BR-20). Sponsor là giảng viên học phần MAN104 (không dùng hệ thống). Product Owner là đại diện Khoa; nếu không có người thật, Hiếu (BA) đóng vai PO proxy.

| Vai trò | Là ai | Việc chính trên hệ thống |
| --- | --- | --- |
| Sinh viên | SV thuộc đợt thực tập do Khoa nhập | Hồ sơ/CV, ứng tuyển, chọn GVHD, nộp báo cáo tuần |
| Doanh nghiệp – HR | Người đại diện tuyển dụng | Hồ sơ DN, gửi yêu cầu tuyển dụng, xét đơn, phỏng vấn, kết quả, phiếu đánh giá cuối kỳ, tạo tài khoản mentor |
| Doanh nghiệp – mentor | Nhân viên DN kèm sinh viên | Xem hồ sơ và xác nhận báo cáo tuần của SV mình kèm; nộp phiếu đánh giá khi được HR giao |
| Giảng viên hướng dẫn | Giảng viên của Khoa | Theo dõi SV được phân công, nhận xét báo cáo, chấm báo cáo cuối |
| Nhà trường | Cán bộ Khoa / Phòng quản lý thực tập, kiêm quản trị | Đợt thực tập, xác minh DN, xuất bản bài, duyệt nguyện vọng, phân công GVHD, chốt kết quả, dashboard |

Ma trận phân quyền (“của mình” = bản ghi thuộc người đó, kiểm tra ở backend theo BR-16):

| Chức năng | Sinh viên | DN – HR | DN – mentor | GVHD | Nhà trường |
| --- | --- | --- | --- | --- | --- |
| Hồ sơ doanh nghiệp | Xem (DN có bài đăng) | Tạo, sửa | Xem | Xem | Xác minh, tạm khóa |
| Yêu cầu tuyển dụng | — | Tạo, theo dõi (của mình) | — | — | Duyệt, yêu cầu bổ sung, từ chối |
| Bài đăng | Xem (đúng đối tượng) | Xem, đề nghị đóng (của mình) | — | Xem | Biên tập, xuất bản, tạm dừng, đóng |
| Đơn ứng tuyển và CV | Nộp, rút, xem (của mình) | Xem, xét (đơn vào bài của mình) | — | — | Xem tất cả |
| Lịch phỏng vấn, kết quả | Xem, xác nhận nơi thực tập | Tạo lịch, gửi kết quả | — | — | Xem |
| Nguyện vọng GVHD | Đăng ký (tối đa 2) | — | — | Xem danh sách chọn mình | Duyệt, phân công, đổi GVHD |
| Báo cáo tuần | Nộp, sửa trước hạn | — | Xác nhận (SV mình kèm) | Nhận xét (SV mình) | Xem |
| Phiếu đánh giá của DN | Xem sau khi chốt | Nộp 1 lần | Nộp khi được HR giao | Xem (SV mình) | Xem, mở lại |
| Điểm và kết quả | Xem sau khi chốt | Xem phần điểm DN | — | Chấm báo cáo cuối (SV mình) | Chốt, mở khóa |
| Dashboard, xuất báo cáo | — | — | — | Xem nhóm SV mình | Xem toàn bộ, xuất Excel |
| Đợt thực tập, hạn mức GVHD, trọng số điểm | — | — | — | — | Cấu hình |
| Hồ sơ sinh viên (CV, liên hệ) | Sửa (của mình) | Xem khi SV nộp đơn vào bài của mình | Xem SV được giao kèm (không xem các đơn khác) | Xem (SV mình) | Xem tất cả |
| Tài khoản người dùng | Đổi mật khẩu (của mình) | Tạo, khóa mentor của DN mình | Đổi mật khẩu (của mình) | Đổi mật khẩu (của mình) | Tạo SV, GVHD; kích hoạt HR; khóa mọi tài khoản |

## 5. Quy trình nghiệp vụ TO-BE

Một đợt thực tập đi qua 6 luồng liền nhau, và nhà trường có mặt ở cả 6 luồng. Sơ đồ dưới cho thấy ai làm bước nào; danh sách sau đó ghi các bước và ngoại lệ.

(Sơ đồ luồng: xem các bước F1–F6 bên dưới.)

Cột tô màu là nhà trường: trường có mặt ở cả 6 luồng, còn doanh nghiệp và sinh viên chỉ gặp nhau qua bài đăng do trường xuất bản.

**F1 – Xác minh doanh nghiệp**

1. Doanh nghiệp đăng ký tài khoản và khai hồ sơ: tên, mã số thuế, địa chỉ, lĩnh vực, người liên hệ, minh chứng (giấy phép hoặc website).
2. Nhà trường kiểm tra và chọn Xác minh, Yêu cầu bổ sung hoặc Từ chối (kèm lý do).
3. Chỉ doanh nghiệp đã xác minh mới gửi được yêu cầu tuyển dụng (BR-01). Ngoại lệ: doanh nghiệp vi phạm bị tạm khóa (BR-18).

**F2 – Yêu cầu tuyển dụng → Bài đăng**

1. HR tạo yêu cầu (lưu Nháp được, bấm Gửi mới chuyển cho trường): vị trí, số lượng, mô tả, yêu cầu, hình thức, địa điểm, phụ cấp, hạn nộp, mentor dự kiến (BR-03).
2. Nhà trường xem xét trong tối đa 3 ngày làm việc và chọn Duyệt, Yêu cầu bổ sung hoặc Từ chối (BR-04).
3. Khi duyệt, hệ thống tạo một Bài đăng ở trạng thái Bản nháp; nhà trường biên tập (chuẩn hóa tiêu đề, gắn ngành và đợt) rồi xuất bản. Yêu cầu và Bài đăng là 2 đối tượng riêng, mỗi đối tượng có vòng đời riêng ở mục 8.
4. Bài tự đóng khi hết hạn hoặc đủ số lượng (BR-05). Ngoại lệ: doanh nghiệp muốn sửa hoặc đóng bài phải gửi đề nghị, nhà trường thực hiện (BR-02).

**F3 – Ứng tuyển → Kết quả**

1. Sinh viên hoàn thiện hồ sơ và CV PDF, tìm và lọc bài đăng.
2. Sinh viên nộp đơn, tối đa 5 đơn đang mở mỗi đợt (BR-07).
3. HR xét đơn: Đang xét → Mời phỏng vấn → Trúng tuyển hoặc Không đạt.
4. Sinh viên xác nhận một nơi; các đơn còn mở tự đóng và hệ thống tạo hồ sơ Thực tập (BR-08).
5. Ngoại lệ: sinh viên tự tìm nơi ngoài hệ thống thì khai báo để nhà trường xác nhận; chưa có nơi khi đến hạn thì Khoa được cảnh báo (BR-09). Với cơ hội loại Việc làm, bước 4 dừng ở “Đã nhận việc” và không tạo hồ sơ Thực tập (BR-17).

**F4 – Chọn hoặc phân công GVHD**

1. Khoa mở thời hạn đăng ký và công bố danh sách GVHD kèm lĩnh vực, hạn mức.
2. Sinh viên đã có nơi thực tập đăng ký tối đa 2 nguyện vọng; GVHD đã đủ hạn mức không còn hiện để chọn (BR-10, BR-11).
3. Hết hạn đăng ký, Khoa duyệt nguyện vọng 1 rồi nguyện vọng 2 theo hạn mức.
4. Sinh viên không đăng ký hoặc không được duyệt thì Khoa phân công (từng SV hoặc theo lô).
5. Ngoại lệ: đổi GVHD giữa kỳ chỉ do Khoa thực hiện, có ghi lý do.

**F5 – Theo dõi thực tập**

1. Sinh viên nộp báo cáo tuần trước hạn.
2. Mentor xác nhận hoặc yêu cầu bổ sung (BR-13).
3. GVHD nhận xét. Ngoại lệ: báo cáo trễ được cảnh báo trong 24 giờ; trễ 2 tuần liên tiếp thì báo cả Khoa (BR-12).

**F6 – Đánh giá và chốt kết quả**

1. Cuối kỳ, doanh nghiệp nộp phiếu đánh giá theo mẫu Khoa; sinh viên nộp báo cáo cuối.
2. GVHD chấm báo cáo cuối; hệ thống tính điểm tổng hợp theo trọng số (BR-14).
3. Nhà trường chốt Đạt, Không đạt hoặc Bỏ dở và khóa kết quả (BR-15).
4. Dashboard cập nhật chỉ số; nhà trường xuất Excel.

## 6. Quy tắc nghiệp vụ

Có 20 quy tắc; mỗi quy tắc phải thành ít nhất 1 test case. Giá trị đánh dấu *(tham số)* để Khoa cấu hình, con số ghi kèm chỉ là mặc định đề xuất.

| Mã | Quy tắc | Luồng |
| --- | --- | --- |
| BR-01 | Chỉ doanh nghiệp đã xác minh (mã số thuế, người liên hệ, minh chứng) mới được gửi yêu cầu tuyển dụng. | F1, F2 |
| BR-02 | Mọi bài đăng do nhà trường xuất bản; doanh nghiệp không sửa trực tiếp bài đã xuất bản, chỉ gửi đề nghị sửa hoặc đóng. | F2 |
| BR-03 | Yêu cầu tuyển dụng bắt buộc có: loại cơ hội, vị trí, số lượng, mô tả, yêu cầu, hình thức, địa điểm, phụ cấp (cho phép “thỏa thuận”), hạn nộp, người liên hệ. | F2 |
| BR-04 | Nhà trường phản hồi yêu cầu trong tối đa 3 ngày làm việc *(tham số)*; từ chối hoặc yêu cầu bổ sung phải có lý do. | F2 |
| BR-05 | Bài đăng tự đóng khi qua hạn nộp hoặc khi số SV đã xác nhận bằng số lượng cần tuyển. | F2, F3 |
| BR-06 | Bài thực tập chỉ hiện cho SV thuộc đợt đang mở và đúng ngành được gắn; bài Việc làm chỉ hiện cho sinh viên có cờ Năm cuối = có, lấy từ file Excel ở FR-03 chứ không suy ra từ khóa học (đối tượng chốt ở Q4). | F2, F3 |
| BR-07 | Mỗi SV có tối đa 5 đơn đang mở trong một đợt *(tham số)*; không nộp trùng một bài; chỉ rút đơn khi chưa có kết quả. | F3 |
| BR-08 | Mỗi SV chỉ xác nhận một nơi thực tập trong một đợt; khi xác nhận, các đơn thực tập còn mở chuyển “Đã đóng”. | F3 |
| BR-09 | SV phải có nơi thực tập (qua hệ thống hoặc khai báo đã được xác nhận) trước hạn của đợt; quá hạn thì Khoa được cảnh báo. | F3 |
| BR-10 | Mỗi SV thực tập có đúng 1 GVHD; mỗi GVHD có hạn mức SV trong một đợt *(tham số, mặc định 10)*. | F4 |
| BR-11 | SV đăng ký tối đa 2 nguyện vọng *(tham số)* trong thời hạn; Khoa duyệt theo thứ tự nguyện vọng và hạn mức; phần còn lại Khoa phân công. | F4 |
| BR-12 | Báo cáo tuần nộp sau hạn bị đánh dấu trễ; trễ 2 tuần liên tiếp *(tham số)* thì cảnh báo cả GVHD và Khoa. Việc phát hiện trễ chạy bằng job hằng ngày lúc 00:05 (tham số), nên cảnh báo xuất hiện trong vòng 24 giờ sau hạn, không tức thời. | F5 |
| BR-13 | Mentor chỉ xác nhận báo cáo của SV được giao cho mình kèm. | F5 |
| BR-14 | Điểm thực tập = điểm doanh nghiệp × w1 + điểm GVHD × w2 *(tham số, chờ Khoa)*; thiếu điểm thành phần thì không chốt được. | F6 |
| BR-15 | Kết quả đã chốt bị khóa; chỉ nhà trường mở khóa được và phải ghi lý do vào nhật ký. | F6 |
| BR-16 | Quyền sở hữu dữ liệu: GVHD chỉ thấy SV mình hướng dẫn; doanh nghiệp chỉ thấy đơn và SV liên quan đến bài của mình; CV chỉ chia sẻ cho doanh nghiệp khi SV nộp đơn. | Tất cả |
| BR-17 | (Should) Cơ hội loại Việc làm dừng ở trạng thái “Đã nhận việc”, không có GVHD hay báo cáo tuần và không tính vào BR-08. | F2, F3 |
| BR-18 | Nhà trường có thể tạm khóa doanh nghiệp; khi đó bài đang mở chuyển “Tạm dừng”, đơn và thực tập đang diễn ra giữ nguyên. | F1, F2 |
| BR-19 | Khai báo nơi thực tập ngoài hệ thống phải nộp trước hạn có nơi thực tập, kèm giấy tiếp nhận của doanh nghiệp. Khoa xác nhận hoặc từ chối trong tối đa 3 ngày làm việc (tham số), từ chối phải có lý do. Bị từ chối khi còn dưới 5 ngày đến hạn thì hạn của sinh viên đó được lùi thêm 5 ngày làm việc (tham số). | F3 |
| BR-20 | Tài khoản: Khoa tạo tài khoản sinh viên (qua FR-03) và GVHD; HR tự đăng ký và được kích hoạt khi doanh nghiệp được xác minh hoặc được yêu cầu bổ sung hồ sơ (để đăng nhập sửa, chưa gửi được yêu cầu tuyển dụng); HR tạo và khóa tài khoản mentor của chính doanh nghiệp mình. Mọi người dùng doanh nghiệp gắn với đúng 1 doanh nghiệp, làm căn cứ cho BR-16. Đặt lại mật khẩu qua link email hết hạn sau 30 phút (tham số). Tài khoản bị khóa không đăng nhập được nhưng dữ liệu giữ nguyên; Khoa khóa được mọi tài khoản. | Tất cả |

## 7. Yêu cầu chức năng

Có 27 yêu cầu, gồm 21 Must, 5 Should và 1 Could (FR-25 có phần Excel ở mức Should); cột Phụ trách lấy theo bảng phân công ở mục 12. Cột BR nối mỗi yêu cầu với quy tắc ở mục 6; mã FR dùng để truy vết sang test case và task trên Jira.

| Mã | Yêu cầu | Vai trò | Mức | Phụ trách | BR |
| --- | --- | --- | --- | --- | --- |
| FR-01 | Đăng nhập, phân quyền 4 vai trò, kiểm tra quyền sở hữu dữ liệu; vòng đời tài khoản (tạo, khóa, đặt lại mật khẩu) | Tất cả | Must | Hiếu (phần chung) | BR-16, 20 |
| FR-02 | Quản lý đợt thực tập: thời gian, hạn có nơi thực tập, hạn đăng ký GVHD, hạn báo cáo | Nhà trường | Must | Bình | BR-09, 11, 12 |
| FR-03 | Nhập danh sách sinh viên từ Excel, gồm cờ Đủ điều kiện và cờ Năm cuối; báo lỗi từng dòng | Nhà trường | Must | Bình | BR-06, 20 |
| FR-04 | Doanh nghiệp đăng ký hồ sơ; nhà trường xác minh, yêu cầu bổ sung, tạm khóa | DN, Nhà trường | Must | Toàn (đăng ký), Bình (xác minh) | BR-01, 18, 20 |
| FR-05 | Doanh nghiệp gửi yêu cầu tuyển dụng (lưu nháp được) và theo dõi trạng thái | DN | Must | Toàn | BR-01, 03 |
| FR-06 | Nhà trường duyệt yêu cầu, biên tập, xuất bản, tạm dừng, đóng bài đăng | Nhà trường | Must | Bình | BR-02, 04, 05, 06 |
| FR-07 | Hồ sơ sinh viên và upload CV (PDF, tối đa 5 MB) | Sinh viên | Must | Hiếu | BR-16 |
| FR-08 | Tìm kiếm, lọc và xem bài đăng đúng đối tượng | Sinh viên | Must | Hiếu | BR-06 |
| FR-09 | Nộp đơn, rút đơn, theo dõi trạng thái đơn | Sinh viên | Must | Hiếu | BR-07 |
| FR-10 | Doanh nghiệp xem ứng viên, xét đơn theo luồng trạng thái | DN | Must | Toàn | BR-16 |
| FR-11 | Lịch phỏng vấn có kiểm tra trùng giờ của sinh viên | DN, Sinh viên | Should | Toàn (đặt lịch), Hiếu (SV xem) | — |
| FR-12 | Gửi kết quả; sinh viên xác nhận một nơi thực tập | DN, Sinh viên | Must | Toàn (gửi), Hiếu (xác nhận) | BR-05, 08 |
| FR-13 | Khai báo nơi thực tập ngoài hệ thống, nhà trường xác nhận | Sinh viên, Nhà trường | Should | Hiếu (khai báo), Bình (xác nhận) | BR-09, 19 |
| FR-14 | Sinh viên đăng ký nguyện vọng GVHD; Khoa duyệt theo hạn mức | Sinh viên, Nhà trường | Must | Hiếu (chọn), Bình (duyệt) | BR-10, 11 |
| FR-15 | Khoa phân công và đổi GVHD (từng SV hoặc theo lô) | Nhà trường | Must | Bình | BR-10 |
| FR-16 | Danh sách SV đang thực tập cho GVHD và mentor | GVHD, DN | Must | Toàn | BR-16 |
| FR-17 | Sinh viên nộp báo cáo tuần | Sinh viên | Must | Hiếu | BR-12 |
| FR-18 | Mentor xác nhận hoặc yêu cầu bổ sung báo cáo tuần | DN | Must | Toàn | BR-13 |
| FR-19 | GVHD nhận xét báo cáo tuần | GVHD | Must | Toàn | BR-16 |
| FR-20 | Cảnh báo báo cáo trễ hạn cho GVHD và Khoa (job quét hằng ngày) | GVHD, Nhà trường | Should | Toàn | BR-12 |
| FR-21 | Thông báo trong ứng dụng và email theo sự kiện | Tất cả | Should | Toàn (phần chung) | — |
| FR-22 | Phiếu đánh giá cuối kỳ của doanh nghiệp theo mẫu Khoa | DN | Must | Toàn | BR-14 |
| FR-23 | GVHD chấm báo cáo cuối; hệ thống tổng hợp điểm | GVHD | Must | Toàn | BR-14 |
| FR-24 | Nhà trường chốt và mở khóa kết quả | Nhà trường | Must | Bình | BR-15 |
| FR-25 | Dashboard chỉ số và xuất Excel | Nhà trường, GVHD | Must (dashboard), Should (Excel) | Bình | — |
| FR-26 | Cơ hội loại Việc làm chính thức, kết thúc ở “Đã nhận việc” | DN, Sinh viên, Nhà trường | Should | Cả nhóm (trên màn hình của mỗi người) | BR-06, 17 |
| FR-27 | Sinh viên đánh giá doanh nghiệp sau thực tập; GVHD xác nhận nhận hướng dẫn | Sinh viên, GVHD | Could | Hiếu, Toàn | — |

Bảy user story quan trọng nhất, viết theo dạng *Cho – Khi – Thì* để chuyển thẳng thành test case:

- **US-01 (FR-05).** Là HR, tôi muốn gửi yêu cầu tuyển dụng để nhà trường đăng bài đến đúng sinh viên.
  - Cho doanh nghiệp chưa xác minh, khi mở trang tạo yêu cầu, thì nút Gửi bị khóa kèm lời nhắc hoàn thiện hồ sơ.
  - Cho yêu cầu thiếu trường bắt buộc (BR-03), khi bấm Gửi, thì hệ thống chặn và chỉ rõ trường thiếu.
  - Khi gửi thành công, thì yêu cầu ở trạng thái “Đã gửi” và nhà trường nhận thông báo.
- **US-02 (FR-06).** Là cán bộ Khoa, tôi muốn biên tập yêu cầu thành bài đăng để sinh viên chỉ thấy cơ hội đáng tin.
  - Khi từ chối hoặc yêu cầu bổ sung, thì bắt buộc nhập lý do và doanh nghiệp thấy lý do đó.
  - Cho bài đã biên tập nhưng chưa xuất bản, khi sinh viên tìm kiếm, thì bài không hiện; hệ thống lưu cả yêu cầu gốc và bản đã biên tập.
  - Cho bài đã qua hạn nộp hoặc đủ số lượng, thì bài tự chuyển “Đã đóng”.
- **US-03 (FR-12).** Là sinh viên, tôi muốn xác nhận một nơi thực tập để bắt đầu thực tập.
  - Cho sinh viên có 2 đơn “Trúng tuyển”, khi xác nhận một nơi, thì các đơn thực tập còn lại chuyển “Đã đóng”.
  - Khi bấm xác nhận đồng thời ở 2 tab, thì chỉ một lần thành công.
- **US-04 (FR-14).** Là sinh viên, tôi muốn chọn GVHD mình mong muốn.
  - Chỉ sinh viên đã có nơi thực tập và còn trong thời hạn mới đăng ký được; tối đa 2 nguyện vọng, không trùng nhau.
  - GVHD đã đủ hạn mức không hiện trong danh sách chọn.
  - Khi Khoa duyệt, thì sinh viên và GVHD nhận thông báo và sinh viên không sửa nguyện vọng được nữa.
- **US-05 (FR-15).** Là cán bộ Khoa, tôi muốn phân công GVHD cho sinh viên chưa có.
  - Màn hình hiện sinh viên chưa có GVHD và số chỗ còn lại của từng GVHD.
  - Khi gán vượt hạn mức, thì hệ thống chặn, trừ khi Khoa nâng hạn mức trước.
  - Khi đổi GVHD giữa kỳ, thì bắt buộc nhập lý do và lịch sử được lưu.
- **US-06 (FR-19, FR-20).** Là GVHD, tôi muốn biết ngay sinh viên nào trễ báo cáo.
  - Danh sách SV của tôi hiện tình trạng tuần này: Đã nộp, Trễ, Chưa đến hạn.
  - Sinh viên trễ xuất hiện trong mục cảnh báo chậm nhất 24 giờ sau hạn.
  - Khi tôi mở hồ sơ sinh viên của GVHD khác, thì hệ thống trả lỗi 403.
- **US-07 (FR-24).** Là cán bộ Khoa, tôi muốn chốt kết quả thực tập.
  - Cho sinh viên thiếu phiếu doanh nghiệp hoặc điểm GVHD, khi chốt, thì hệ thống chặn và nêu phần còn thiếu.
  - Điểm tổng hợp tính đúng công thức BR-14.
  - Sau khi chốt, mọi thay đổi bị chặn; mở khóa bắt buộc nhập lý do và được ghi nhật ký.

## 8. Vòng đời trạng thái

Năm đối tượng có trạng thái phải được cài đặt thành state machine ở backend, không để giao diện tự quyết định. Mỗi bước chuyển ghi người thực hiện và thời điểm (NFR-06).

Chi tiết từng trạng thái và bước chuyển hợp lệ: xem `docs/trang-thai.md`.

Mỗi mũi tên là một test case hợp lệ. Thêm mỗi đối tượng một test bước chuyển trái phép, ví dụ từ “Không đạt” về “Đang xét”.

## 9. Dữ liệu chính và chỉ số thống kê

15 thực thể đủ cho toàn bộ Must và Should; đây là đầu vào để vẽ ERD. Hai ràng buộc phải đặt ở mức CSDL: mỗi sinh viên chỉ có một Thực tập trong một đợt (BR-08) và mỗi cặp sinh viên – bài đăng chỉ có một đơn (BR-07).

| Thực thể | Thuộc tính chính | Liên kết |
| --- | --- | --- |
| Người dùng | Email, mật khẩu băm, vai trò, trạng thái (Hoạt động / Đã khóa), doanh nghiệp (với HR và mentor) | Một doanh nghiệp có nhiều người dùng (HR, mentor) |
| Đợt thực tập | Học kỳ, ngày bắt đầu/kết thúc, hạn có nơi thực tập, hạn đăng ký GVHD, lịch nộp báo cáo, trạng thái | Có nhiều sinh viên và bài đăng |
| Sinh viên | MSSV, họ tên, ngành, lớp, cờ Đủ điều kiện thực tập, cờ Năm cuối (có/không, Khoa điền trong file Excel), CV | Thuộc đợt; có đơn, nguyện vọng, thực tập |
| Doanh nghiệp | Tên, mã số thuế, địa chỉ, lĩnh vực, trạng thái xác minh, lý do | Có yêu cầu tuyển dụng và người dùng |
| Giảng viên | Mã GV, lĩnh vực, hạn mức theo đợt | Có nguyện vọng và phân công |
| Yêu cầu tuyển dụng | Loại cơ hội, vị trí, số lượng, mô tả, yêu cầu, hạn nộp, phụ cấp, trạng thái (Nháp, Đã gửi, Đang xem xét, Cần bổ sung, Từ chối, Đã duyệt), lý do | Thuộc 1 doanh nghiệp; sinh ra tối đa 1 bài đăng |
| Bài đăng | Tiêu đề, nội dung đã biên tập, ngành, đợt, loại cơ hội, trạng thái (Bản nháp, Đã xuất bản, Tạm dừng, Đã đóng), ngày xuất bản/đóng | Từ 1 yêu cầu; có nhiều đơn |
| Đơn ứng tuyển | Trạng thái, ngày nộp, bản CV lúc nộp, lịch sử trạng thái | Sinh viên × bài đăng, duy nhất |
| Lịch phỏng vấn | Thời gian, hình thức, địa điểm hoặc link | Thuộc 1 đơn |
| Nguyện vọng GVHD | Thứ tự (1, 2), trạng thái | Sinh viên × giảng viên trong đợt |
| Thực tập | Doanh nghiệp, vị trí, mentor, GVHD, ngày bắt đầu/kết thúc, nguồn (hệ thống / khai báo), trạng thái | Duy nhất mỗi sinh viên mỗi đợt |
| Báo cáo tuần | Tuần số, nội dung, file, đúng hạn/trễ, xác nhận mentor, nhận xét GVHD | Thuộc 1 thực tập |
| Phiếu đánh giá doanh nghiệp | Điểm từng tiêu chí, nhận xét, ngày nộp | 1 thực tập |
| Kết quả thực tập | Điểm doanh nghiệp, điểm GVHD, điểm tổng, xếp loại, đã chốt | 1 thực tập |
| Thông báo, Nhật ký | Người nhận, sự kiện, đã đọc / người làm, hành động, thời điểm, lý do | Toàn hệ thống |

Dashboard của nhà trường có 9 chỉ số, lọc theo đợt, ngành, doanh nghiệp và GVHD. Mẫu số bằng 0 thì hiển “—”, không báo lỗi.

| Chỉ số | Cách tính | Gắn mục tiêu |
| --- | --- | --- |
| Tỷ lệ có nơi thực tập | SV có Thực tập đã xác nhận ÷ SV trong đợt | — |
| Tỷ lệ trúng tuyển | Đơn “Trúng tuyển” ÷ đơn đã nộp | — |
| Số đơn trung bình mỗi SV | Tổng đơn ÷ SV có ít nhất 1 đơn | — |
| Thời gian xử lý yêu cầu tuyển dụng | Trung bình (ngày xuất bản − ngày gửi), tính theo ngày làm việc | G2 |
| Tỷ lệ có GVHD đúng hạn | SV có GVHD trước ngày bắt đầu ÷ SV có nơi thực tập | G3 |
| Tỷ lệ nộp báo cáo đúng hạn | Báo cáo đúng hạn ÷ báo cáo phải nộp | G4 |
| Tỷ lệ hoàn thành thực tập | SV “Hoàn thành – Đạt” ÷ SV đã bắt đầu thực tập | — |
| Điểm thực tập trung bình | Trung bình điểm tổng đã chốt | — |
| Tỷ lệ nhận việc (Should) | SV “Đã nhận việc” ÷ SV năm cuối có ít nhất 1 đơn việc làm | — |

G5 được kiểm bằng cách so cả 9 chỉ số với bảng tính tay trên cùng bộ dữ liệu mẫu.

## 10. Yêu cầu phi chức năng

Tám yêu cầu dưới đây đều có cách kiểm cụ thể. Hai yêu cầu rủi ro nhất là NFR-01 (phân quyền) và NFR-08 (thao tác đồng thời), vì lỗi ở đây làm sai dữ liệu chứ không chỉ sai giao diện.

| Mã | Nhóm | Yêu cầu | Cách kiểm |
| --- | --- | --- | --- |
| NFR-01 | Bảo mật | Mật khẩu băm bcrypt; token truy cập hết hạn sau 15 phút kèm refresh token; HTTPS; kiểm tra quyền ở backend cho mọi API | Test 401/403 cho từng API theo ma trận mục 4 |
| NFR-02 | Quyền riêng tư | Demo chỉ dùng dữ liệu giả lập; CV mở qua link ký có hạn 15 phút; chỉ thu thập trường cần thiết; tuân thủ quy định hiện hành về bảo vệ dữ liệu cá nhân | Checklist quyền riêng tư trước UAT |
| NFR-03 | Hiệu năng | P95 ≤ 2 giây cho tìm bài, nộp đơn, mở danh sách SV, dashboard, với 500 SV, 50 doanh nghiệp, 1.000 đơn mẫu | Đo bằng k6 hoặc JMeter |
| NFR-04 | Dễ dùng | Responsive từ màn hình 360 px; tiếng Việt; sinh viên nộp đơn tối đa 3 bước từ trang chi tiết bài | Thử trên điện thoại thật trong UAT |
| NFR-05 | Tin cậy | Backup CSDL hằng ngày, thử restore ít nhất 1 lần trước nghiệm thu; lỗi gửi email không làm hỏng thao tác chính | Biên bản thử restore |
| NFR-06 | Truy vết | Ghi nhật ký khi duyệt doanh nghiệp, xuất bản bài, phân công hoặc đổi GVHD, chốt hoặc mở khóa điểm: ai, lúc nào, lý do | Kiểm tra log sau mỗi kịch bản UAT |
| NFR-07 | Bảo trì | README cài đặt; tài liệu API (OpenAPI/Swagger); nạp dữ liệu mẫu bằng một lệnh | Người ngoài nhóm tự cài được |
| NFR-08 | Toàn vẹn dữ liệu | Xác nhận nơi thực tập và duyệt nguyện vọng theo hạn mức chạy trong transaction, có khóa chống ghi trùng | Test hai thao tác đồng thời |

## 11. Giả định và câu hỏi mở

Nhóm trưởng cần có câu trả lời cho 10 câu hỏi dưới đây trước Dec 4, 2026. Trong lúc chờ, nhóm làm theo giá trị mặc định; vì đã là tham số nên đổi sau không phải sửa code.

Giả định:

- **A1.** Dự án chạy trong một học kỳ khoảng 15 tuần, mỗi thành viên khoảng 10 giờ/tuần.
- **A2.** Mời được ít nhất 1 người cho mỗi vai trò (sinh viên, doanh nghiệp, GVHD, cán bộ Khoa) để khảo sát và UAT; nếu không, thành viên đóng vai theo kịch bản.
- **A3.** Danh sách sinh viên do Khoa cung cấp qua Excel; không tích hợp hệ thống đào tạo.
- **A4.** Mỗi sinh viên thực tập tại đúng một doanh nghiệp trong một đợt.
- **A5.** Hạ tầng dùng gói miễn phí; hệ thống không xử lý thanh toán.

Câu hỏi mở (hỏi giảng viên học phần hoặc cán bộ Khoa):

- [ ] **Q1.** Trọng số điểm doanh nghiệp / GVHD là bao nhiêu? Mặc định tạm 50 / 50 để làm demo.
- [ ] **Q2.** Mỗi GVHD hướng dẫn tối đa bao nhiêu sinh viên một đợt? Mặc định 10.
- [ ] **Q3.** Sinh viên được đăng ký mấy nguyện vọng GVHD? Mặc định 2.
- [ ] **Q4.** Ai được ứng tuyển việc làm chính thức: chỉ sinh viên năm cuối hay cả cựu sinh viên? Mặc định chỉ sinh viên năm cuối.
- [ ] **Q5.** Xác minh doanh nghiệp cần những giấy tờ gì? Mặc định: mã số thuế, người liên hệ, website hoặc giấy phép kinh doanh.
- [ ] **Q6.** Sinh viên có được tự tìm nơi thực tập ngoài hệ thống không? Mặc định có, nhưng phải được Khoa xác nhận.
- [ ] **Q7.** Mỗi sinh viên được giữ tối đa bao nhiêu đơn đang mở? Mặc định 5.
- [ ] **Q8.** Báo cáo tuần theo mẫu cố định hay tự do? Mặc định 3 mục: việc đã làm, kết quả, kế hoạch tuần sau.
- [ ] **Q9.** Giảng viên học phần chấm dựa trên sản phẩm nào (tài liệu quản lý, SRS, demo)? Câu trả lời quyết định nhóm dồn sức vào đâu.
- [ ] **Q10 (quan trọng nhất).** Học phần còn bao nhiêu tuần và hạn nộp sản phẩm cuối là ngày nào? Kế hoạch đang dựa trên giả định A1 (15 tuần); nếu ngắn hơn, nhóm cắt phạm vi theo thứ tự ở R4 và gộp sprint.

## 12. Phân công 3 người

Mỗi người làm trọn màn hình của một nhóm vai trò, cả giao diện lẫn API. Bình giữ màn hình Nhà trường, Hiếu giữ màn hình Sinh viên, Toàn (nhóm trưởng) giữ màn hình Doanh nghiệp và GVHD.

| Người | Màn hình phụ trách | Yêu cầu |
| --- | --- | --- |
| Bình – Nhà trường | Quản lý đợt thực tập · Nhập SV từ Excel · Xác minh doanh nghiệp · Duyệt yêu cầu, biên tập và xuất bản bài đăng · Duyệt nguyện vọng và phân công GVHD · Xác nhận nơi thực tập ngoài hệ thống · Chốt kết quả · Dashboard và xuất Excel · Quản lý tài khoản | FR-02, 03, 04, 06, 13, 14, 15, 24, 25 |
| Hiếu – Sinh viên | Hồ sơ và CV · Tìm bài đăng · Nộp, rút, theo dõi đơn · Xem lịch phỏng vấn · Xác nhận nơi thực tập · Khai báo nơi thực tập ngoài hệ thống · Chọn nguyện vọng GVHD · Nộp báo cáo tuần · Xem điểm | FR-07, 08, 09, 11, 12, 13, 14, 17 |
| Toàn (nhóm trưởng) – Doanh nghiệp và GVHD | HR: hồ sơ doanh nghiệp, gửi yêu cầu tuyển dụng, xét ứng viên, đặt lịch phỏng vấn, gửi kết quả, phiếu đánh giá, tạo tài khoản mentor · Mentor: xác nhận báo cáo tuần · GVHD: danh sách SV, nhận xét báo cáo, chấm báo cáo cuối | FR-04, 05, 10, 11, 12, 16, 18, 19, 20, 22, 23 |

Việc làm chính thức (FR-26) không có màn hình riêng: mỗi người thêm loại cơ hội này vào màn hình của mình.

| Phần dùng chung | Người giữ |
| --- | --- |
| CSDL: ERD, migration, dữ liệu mẫu | Bình |
| Đăng nhập, phân quyền, tài khoản, layout và menu theo vai trò | Hiếu |
| Luồng trạng thái đơn ứng tuyển (nộp → xét → kết quả → xác nhận) | Hiếu |
| Thông báo, email, job quét báo cáo trễ | Toàn |
| GitHub và triển khai bản demo | Toàn |

Ba quy ước khi làm chung:

- Chỉ người giữ mới sửa cấu trúc của phần dùng chung; người khác cần thay đổi thì báo trong nhóm.
- Màn hình cần dữ liệu của người khác thì dùng dữ liệu mẫu trước, ghép thật khi tích hợp.
- Kiểm thử chéo: Bình test màn hình Sinh viên, Hiếu test màn hình Doanh nghiệp và GVHD, Toàn test màn hình Nhà trường.

