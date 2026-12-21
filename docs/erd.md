# ERD - CSDL THB Careers

Nguồn: `Careers-Service/database/schema.sql` (người giữ CSDL: Đỗ Thanh Bình).
Sơ đồ dưới đây GitHub hiển thị trực tiếp (Mermaid).

```mermaid
erDiagram
  users ||--o| lecturers : "1-1 (user_id)"
  users ||--o| students : "1-1 (user_id)"
  users |o--o| companies : "owner_user_id / company_id"
  internship_periods ||--o{ students : "period_id"
  internship_periods ||--o{ job_requests : "period_id"
  internship_periods ||--o{ job_posts : "period_id"
  internship_periods ||--o{ internships : "period_id"
  companies ||--o{ job_requests : "company_id"
  job_requests ||--o| job_posts : "1-1 (request_id)"
  job_posts ||--o{ applications : "post_id"
  students ||--o{ applications : "student_id (BR-07: 1 don / bai)"
  applications ||--o{ interviews : "application_id"
  students ||--o{ lecturer_wishes : "student_id"
  lecturers ||--o{ lecturer_wishes : "lecturer_id"
  students ||--o{ internships : "student_id (BR-08: 1 thuc tap / dot)"
  applications |o--o| internships : "application_id"
  companies |o--o{ internships : "company_id"
  lecturers |o--o{ internships : "lecturer_id (GVHD)"
  users |o--o{ internships : "mentor_user_id / finalized_by"
  internships ||--o{ weekly_reports : "internship_id"
  internships ||--o{ evaluations : "internship_id (DN / GV)"
  users ||--o{ evaluations : "evaluator_id"
  users ||--o{ notifications : "user_id"
  users |o--o{ audit_logs : "actor_id"

  settings { string key_name PK }
  users { int id PK }
  internship_periods { int id PK }
  lecturers { int id PK }
  students { int id PK }
  companies { int id PK }
  job_requests { int id PK }
  job_posts { int id PK }
  applications { int id PK }
  interviews { int id PK }
  lecturer_wishes { int id PK }
  internships { int id PK }
  weekly_reports { int id PK }
  evaluations { int id PK }
  notifications { int id PK }
  audit_logs { int id PK }
```

## Ràng buộc ở CSDL
| Quy tắc | Ràng buộc |
|---|---|
| BR-07: mỗi cặp SV - bài đăng chỉ 1 đơn | `applications` UNIQUE (post_id, student_id) |
| BR-08: mỗi SV chỉ 1 thực tập đang hiệu lực trong 1 đợt | `internships` UNIQUE (student_id, active_key); `active_key` là cột generated, NULL khi REJECTED/DROPPED |
| Mỗi yêu cầu tuyển dụng sinh tối đa 1 bài đăng | `job_posts.request_id` UNIQUE |
| Mỗi SV: 1 nguyện vọng cho mỗi mức ưu tiên và mỗi GV | `lecturer_wishes` UNIQUE (student_id, priority), UNIQUE (student_id, lecturer_id) |
| Mỗi tuần 1 báo cáo; mỗi loại 1 đánh giá | `weekly_reports` UNIQUE (internship_id, week_no); `evaluations` UNIQUE (internship_id, type) |
| BR-03, FR-18, FR-22 (migration 002) | `job_requests.description`, `work_mode`, `contact_person`; `weekly_reports.needs_revision`; `evaluations.criteria` (JSON) |
| Tham số cấu hình không viết cứng | bảng `settings` (số đơn tối đa, hạn mức GV, số nguyện vọng, trọng số, điểm đạt, hạn phản hồi, số tuần trễ) |
| NFR-06: nhật ký thao tác | bảng `audit_logs` (người làm, hành động, trạng thái trước/sau, lý do) |
