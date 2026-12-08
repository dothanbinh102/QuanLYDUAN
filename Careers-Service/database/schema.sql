-- =====================================================
-- THB Careers - Lược đồ CSDL MySQL 8
-- =====================================================
CREATE DATABASE IF NOT EXISTS thb_careers CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE thb_careers;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS notifications, evaluations, weekly_reports, internships, lecturer_wishes,
  interviews, applications, job_posts, job_requests, companies, students, lecturers,
  internship_periods, users;
SET FOREIGN_KEY_CHECKS = 1;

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

-- ---------- Đợt thực tập (Nhà trường tạo) ----------
CREATE TABLE internship_periods (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(150) NOT NULL,
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  status      ENUM('DRAFT','OPEN','RUNNING','CLOSED') NOT NULL DEFAULT 'DRAFT',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------- Giảng viên hướng dẫn ----------
CREATE TABLE lecturers (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL UNIQUE,
  lecturer_code VARCHAR(20) NOT NULL UNIQUE,
  department  VARCHAR(120),
  max_students INT NOT NULL DEFAULT 10,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ---------- Sinh viên ----------
CREATE TABLE students (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  user_id      INT NOT NULL UNIQUE,
  student_code VARCHAR(20) NOT NULL UNIQUE,
  class_name   VARCHAR(50),
  major        VARCHAR(120),
  phone        VARCHAR(20),
  cv_url       VARCHAR(255),
  skills       TEXT,
  period_id    INT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (period_id) REFERENCES internship_periods(id) ON DELETE SET NULL
);

-- ---------- Doanh nghiệp ----------
CREATE TABLE companies (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  owner_user_id INT NOT NULL,                     -- tài khoản HR chính
  name         VARCHAR(200) NOT NULL,
  tax_code     VARCHAR(20) UNIQUE,
  address      VARCHAR(255),
  website      VARCHAR(150),
  description  TEXT,
  verify_status ENUM('PENDING','VERIFIED','REJECTED') NOT NULL DEFAULT 'PENDING',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_user_id) REFERENCES users(id)
);

-- Mentor thuộc doanh nghiệp: users.role = MENTOR, liên kết qua bảng này
ALTER TABLE users ADD COLUMN company_id INT NULL,
  ADD CONSTRAINT fk_users_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL;

-- ---------- Yêu cầu tuyển dụng (DN gửi trường duyệt) ----------
CREATE TABLE job_requests (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  company_id   INT NOT NULL,
  period_id    INT NULL,
  title        VARCHAR(200) NOT NULL,
  job_type     ENUM('INTERNSHIP','FULLTIME') NOT NULL DEFAULT 'INTERNSHIP',
  quantity     INT NOT NULL DEFAULT 1,
  requirements TEXT,
  benefits     TEXT,
  location     VARCHAR(200),
  deadline     DATE,
  status       ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
  review_note  VARCHAR(255),
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
  FOREIGN KEY (period_id) REFERENCES internship_periods(id) ON DELETE SET NULL
);

-- ---------- Bài đăng (trường đăng sau khi duyệt) ----------
CREATE TABLE job_posts (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  request_id   INT NOT NULL UNIQUE,
  published_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_open      TINYINT(1) NOT NULL DEFAULT 1,
  FOREIGN KEY (request_id) REFERENCES job_requests(id) ON DELETE CASCADE
);

-- ---------- Đơn ứng tuyển ----------
CREATE TABLE applications (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  post_id      INT NOT NULL,
  student_id   INT NOT NULL,
  cover_letter TEXT,
  cv_url       VARCHAR(255),
  status       ENUM('SUBMITTED','REVIEWING','INTERVIEW','OFFERED','REJECTED','WITHDRAWN','ACCEPTED')
               NOT NULL DEFAULT 'SUBMITTED',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_app (post_id, student_id),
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

-- ---------- Nguyện vọng GVHD ----------
CREATE TABLE lecturer_wishes (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  student_id  INT NOT NULL,
  lecturer_id INT NOT NULL,
  priority    TINYINT NOT NULL DEFAULT 1,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (lecturer_id) REFERENCES lecturers(id) ON DELETE CASCADE
);

-- ---------- Nơi thực tập chính thức (trong hoặc ngoài hệ thống) ----------
CREATE TABLE internships (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  student_id     INT NOT NULL,
  period_id      INT NULL,
  application_id INT NULL,                 -- NULL nếu khai báo ngoài hệ thống
  company_id     INT NULL,
  external_company_name VARCHAR(200),      -- khi DN ngoài hệ thống
  mentor_user_id INT NULL,
  lecturer_id    INT NULL,
  start_date     DATE,
  end_date       DATE,
  source         ENUM('SYSTEM','EXTERNAL') NOT NULL DEFAULT 'SYSTEM',
  status         ENUM('PENDING_CONFIRM','ACTIVE','COMPLETED','CANCELLED') NOT NULL DEFAULT 'PENDING_CONFIRM',
  final_score    DECIMAL(4,2) NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (period_id) REFERENCES internship_periods(id) ON DELETE SET NULL,
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE SET NULL,
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL,
  FOREIGN KEY (mentor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (lecturer_id) REFERENCES lecturers(id) ON DELETE SET NULL
);

-- ---------- Báo cáo tuần ----------
CREATE TABLE weekly_reports (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  internship_id   INT NOT NULL,
  week_no         INT NOT NULL,
  content         TEXT NOT NULL,
  file_url        VARCHAR(255),
  submitted_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  mentor_confirmed TINYINT(1) NOT NULL DEFAULT 0,
  mentor_note     VARCHAR(255),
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
