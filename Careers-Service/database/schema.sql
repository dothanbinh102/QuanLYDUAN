-- =====================================================
-- THB Careers - Lược đồ CSDL MySQL 8 (người giữ: Bình)
-- Trạng thái theo docs/trang-thai.md; tham số theo CLAUDE.md quy tắc 5.
-- =====================================================
CREATE DATABASE IF NOT EXISTS thb_careers CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE thb_careers;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS audit_logs, settings, notifications, evaluations, weekly_reports, internships,
  lecturer_wishes, interviews, applications, job_posts, job_requests, companies, students, lecturers,
  internship_periods, users;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------- Tham số cấu hình (không viết cứng trong code) ----------
CREATE TABLE settings (
  `key`       VARCHAR(50) PRIMARY KEY,
  value       VARCHAR(100) NOT NULL,
  description VARCHAR(255)
);
INSERT INTO settings (`key`, value, description) VALUES
  ('max_open_applications', '5',  'BR-07: số đơn đang mở tối đa mỗi SV mỗi đợt'),
  ('lecturer_quota',        '10', 'BR-10: hạn mức SV mặc định của GVHD mỗi đợt'),
  ('max_wishes',            '2',  'BR-11: số nguyện vọng GVHD'),
  ('weight_company',        '50', 'BR-14: trọng số điểm doanh nghiệp (%)'),
  ('weight_lecturer',       '50', 'BR-14: trọng số điểm GVHD (%)'),
  ('pass_score',            '5',  'BR-14: điểm tổng tối thiểu để Đạt'),
  ('response_days',         '3',  'BR-04: hạn phản hồi yêu cầu (ngày làm việc)'),
  ('late_weeks_alert',      '2',  'BR-12: số tuần trễ liên tiếp để cảnh báo Khoa'),
  ('external_extend_threshold', '5', 'BR-19: bị từ chối khi còn dưới N ngày đến hạn thì được lùi hạn'),
  ('external_extend_days',  '5',  'BR-19: số ngày làm việc lùi thêm khi bị từ chối sát hạn');

-- ---------- Tài khoản dùng chung ----------
CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name     VARCHAR(120) NOT NULL,
  role          ENUM('SCHOOL','STUDENT','COMPANY','MENTOR','LECTURER') NOT NULL,
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------- Đợt thực tập (FR-02) ----------
CREATE TABLE internship_periods (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  name               VARCHAR(150) NOT NULL,
  start_date         DATE NOT NULL,
  end_date           DATE NOT NULL,
  placement_deadline DATE NULL,             -- BR-09: hạn có nơi thực tập
  wish_deadline      DATE NULL,             -- BR-11: hạn đăng ký GVHD
  report_weekday     TINYINT NOT NULL DEFAULT 7, -- BR-12: hạn nộp báo cáo tuần (1 = Thứ 2 … 7 = Chủ nhật)
  status             ENUM('DRAFT','OPEN','RUNNING','CLOSED') NOT NULL DEFAULT 'DRAFT',
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------- Giảng viên hướng dẫn ----------
CREATE TABLE lecturers (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  user_id       INT NOT NULL UNIQUE,
  lecturer_code VARCHAR(20) NOT NULL UNIQUE,
  department    VARCHAR(120),
  max_students  INT NOT NULL DEFAULT 10,    -- BR-10: hạn mức (Khoa nâng được)
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ---------- Sinh viên (FR-03) ----------
CREATE TABLE students (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  user_id       INT NOT NULL UNIQUE,
  student_code  VARCHAR(20) NOT NULL UNIQUE,
  class_name    VARCHAR(50),
  major         VARCHAR(120),
  phone         VARCHAR(20),
  cv_url        VARCHAR(255),
  skills        TEXT,
  period_id     INT NULL,
  is_eligible   TINYINT(1) NOT NULL DEFAULT 1, -- cờ Đủ điều kiện (Excel)
  is_final_year TINYINT(1) NOT NULL DEFAULT 0, -- BR-06: cờ Năm cuối (Excel)
  placement_extended_until DATE NULL,          -- BR-19: hạn có nơi thực tập riêng của SV sau khi được lùi
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (period_id) REFERENCES internship_periods(id) ON DELETE SET NULL
);

-- ---------- Doanh nghiệp (FR-04, BR-01, BR-18) ----------
CREATE TABLE companies (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  owner_user_id INT NOT NULL,
  name          VARCHAR(200) NOT NULL,
  tax_code      VARCHAR(20) UNIQUE,
  address       VARCHAR(255),
  website       VARCHAR(150),
  description   TEXT,
  verify_status ENUM('PENDING','NEED_INFO','VERIFIED','REJECTED','SUSPENDED') NOT NULL DEFAULT 'PENDING',
  verify_note   VARCHAR(255),               -- lý do bổ sung / từ chối / tạm khóa
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_user_id) REFERENCES users(id)
);

ALTER TABLE users ADD COLUMN company_id INT NULL,
  ADD CONSTRAINT fk_users_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL;

-- ---------- Yêu cầu tuyển dụng (FR-05, FR-06) ----------
CREATE TABLE job_requests (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  company_id   INT NOT NULL,
  period_id    INT NULL,
  title        VARCHAR(200) NOT NULL,
  job_type     ENUM('INTERNSHIP','FULLTIME') NOT NULL DEFAULT 'INTERNSHIP',
  quantity     INT NOT NULL DEFAULT 1,
  description  TEXT,                        -- BR-03: mô tả công việc
  work_mode    ENUM('ONSITE','HYBRID','REMOTE') NULL, -- BR-03: hình thức làm việc
  requirements TEXT,
  benefits     TEXT,
  location     VARCHAR(200),
  deadline     DATE,
  contact_person VARCHAR(200),              -- BR-03: người liên hệ
  status       ENUM('DRAFT','SUBMITTED','REVIEWING','NEED_INFO','REJECTED','APPROVED') NOT NULL DEFAULT 'SUBMITTED',
  review_note  VARCHAR(255),
  submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  FOREIGN KEY (period_id) REFERENCES internship_periods(id) ON DELETE SET NULL
);

-- ---------- Bài đăng (FR-06) ----------
-- is_open là cột sinh tự động từ status để code cũ (WHERE is_open = 1) vẫn chạy.
CREATE TABLE job_posts (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  request_id   INT NOT NULL UNIQUE,
  title        VARCHAR(200) NULL,           -- tiêu đề đã biên tập (NULL = dùng của yêu cầu)
  content      TEXT NULL,                   -- nội dung đã biên tập
  major        VARCHAR(120) NULL,           -- BR-06: ngành được gắn
  period_id    INT NULL,
  status       ENUM('DRAFT','PUBLISHED','PAUSED','CLOSED') NOT NULL DEFAULT 'DRAFT',
  is_open      TINYINT(1) AS (status = 'PUBLISHED') STORED,
  published_at DATETIME NULL,
  closed_at    DATETIME NULL,
  FOREIGN KEY (request_id) REFERENCES job_requests(id) ON DELETE CASCADE,
  FOREIGN KEY (period_id) REFERENCES internship_periods(id) ON DELETE SET NULL
);

-- ---------- Đơn ứng tuyển (docs/trang-thai.md mục 4) ----------
-- SUBMITTED Đã nộp · REVIEWING Đang xét · INTERVIEW Mời phỏng vấn · OFFERED Trúng tuyển
-- ACCEPTED Đã xác nhận (bài FULLTIME hiển thị "Đã nhận việc", BR-17) · REJECTED Không đạt
-- WITHDRAWN Rút đơn (SV tự rút) · DECLINED SV từ chối offer · CLOSED Đã đóng (hệ thống tự đóng, BR-05/BR-08)
-- Migration cho CSDL cũ: database/migrations/001_application_declined_closed.sql
CREATE TABLE applications (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  post_id      INT NOT NULL,
  student_id   INT NOT NULL,
  cover_letter TEXT,
  cv_url       VARCHAR(255),
  status       ENUM('SUBMITTED','REVIEWING','INTERVIEW','OFFERED','REJECTED','WITHDRAWN','ACCEPTED','DECLINED','CLOSED')
               NOT NULL DEFAULT 'SUBMITTED',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_app (post_id, student_id),   -- BR-07
  FOREIGN KEY (post_id) REFERENCES job_posts(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- ---------- Lịch phỏng vấn ----------
CREATE TABLE interviews (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  application_id INT NOT NULL,
  scheduled_at   DATETIME NOT NULL,
  mode           ENUM('ONLINE','OFFLINE') NOT NULL DEFAULT 'ONLINE',
  location       VARCHAR(255),
  note           VARCHAR(255),
  result         ENUM('PENDING','PASS','FAIL') NOT NULL DEFAULT 'PENDING',
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
);

-- ---------- Nguyện vọng GVHD (FR-14) ----------
CREATE TABLE lecturer_wishes (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  student_id  INT NOT NULL,
  lecturer_id INT NOT NULL,
  priority    TINYINT NOT NULL DEFAULT 1,
  status      ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_wish_priority (student_id, priority),
  UNIQUE KEY uq_wish_lecturer (student_id, lecturer_id),
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (lecturer_id) REFERENCES lecturers(id) ON DELETE CASCADE
);

-- ---------- Thực tập (trong hoặc ngoài hệ thống) ----------
-- active_key = period_id khi thực tập còn hiệu lực, NULL khi bị từ chối/bỏ dở
-- -> ràng buộc "mỗi SV chỉ 1 Thực tập trong 1 đợt" (BR-08) ở mức CSDL.
CREATE TABLE internships (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  student_id     INT NOT NULL,
  period_id      INT NULL,
  application_id INT NULL,
  company_id     INT NULL,
  external_company_name VARCHAR(200),
  external_proof_url    VARCHAR(255),       -- BR-19: giấy tiếp nhận
  position       VARCHAR(200),
  mentor_user_id INT NULL,
  lecturer_id    INT NULL,
  start_date     DATE,
  end_date       DATE,
  source         ENUM('SYSTEM','EXTERNAL') NOT NULL DEFAULT 'SYSTEM',
  status         ENUM('PENDING_CONFIRM','ACTIVE','PENDING_EVAL','FINALIZED','DROPPED','REJECTED')
                 NOT NULL DEFAULT 'PENDING_CONFIRM',
  status_note    VARCHAR(255),
  final_score    DECIMAL(4,2) NULL,
  final_result   ENUM('PASS','FAIL') NULL,
  finalized_at   DATETIME NULL,
  finalized_by   INT NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  active_key     INT AS (IF(status IN ('REJECTED','DROPPED'), NULL, IFNULL(period_id, 0))) STORED,
  UNIQUE KEY uq_student_period (student_id, active_key),
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  -- MySQL không cho SET NULL trên cột gốc của cột sinh active_key -> giữ RESTRICT
  FOREIGN KEY (period_id) REFERENCES internship_periods(id),
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE SET NULL,
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL,
  FOREIGN KEY (mentor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (lecturer_id) REFERENCES lecturers(id) ON DELETE SET NULL,
  FOREIGN KEY (finalized_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ---------- Báo cáo tuần ----------
CREATE TABLE weekly_reports (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  internship_id    INT NOT NULL,
  week_no          INT NOT NULL,
  content          TEXT NOT NULL,
  file_url         VARCHAR(255),
  submitted_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_late          TINYINT(1) NOT NULL DEFAULT 0,
  mentor_confirmed TINYINT(1) NOT NULL DEFAULT 0,
  needs_revision   TINYINT(1) NOT NULL DEFAULT 0, -- FR-18: mentor yêu cầu bổ sung, lý do ở mentor_note
  mentor_note      VARCHAR(255),
  lecturer_comment TEXT,
  UNIQUE KEY uq_week (internship_id, week_no),
  FOREIGN KEY (internship_id) REFERENCES internships(id) ON DELETE CASCADE
);

-- ---------- Phiếu đánh giá (DN) và điểm báo cáo cuối (GVHD) ----------
CREATE TABLE evaluations (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  internship_id  INT NOT NULL,
  evaluator_id   INT NOT NULL,
  type           ENUM('COMPANY','LECTURER') NOT NULL,
  score          DECIMAL(4,2) NOT NULL,
  criteria       JSON NULL,                 -- FR-22: [{key,label,score}] của phiếu doanh nghiệp
  comment        TEXT,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_eval (internship_id, type),
  FOREIGN KEY (internship_id) REFERENCES internships(id) ON DELETE CASCADE,
  FOREIGN KEY (evaluator_id) REFERENCES users(id)
);

-- ---------- Thông báo ----------
CREATE TABLE notifications (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  title      VARCHAR(200) NOT NULL,
  body       TEXT,
  link       VARCHAR(255),
  is_read    TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ---------- Nhật ký (NFR-06): ai, lúc nào, làm gì, lý do ----------
CREATE TABLE audit_logs (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  actor_id    INT NULL,
  action      VARCHAR(60) NOT NULL,
  entity      VARCHAR(40) NOT NULL,
  entity_id   INT NULL,
  from_status VARCHAR(30),
  to_status   VARCHAR(30),
  reason      VARCHAR(255),
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_entity (entity, entity_id),
  FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
);
