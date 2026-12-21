-- =====================================================
-- Migration 002 (Toàn thêm giúp, Bình giữ CSDL xem lại) – 2026-12-21
-- job_requests: mô tả, hình thức, người liên hệ (BR-03)
-- weekly_reports: mentor yêu cầu bổ sung (FR-18)
-- evaluations: điểm từng tiêu chí của phiếu doanh nghiệp (FR-22)
-- Chỉ thêm cột, không sửa dữ liệu cũ. Chạy: npm run db:migrate (chạy lại nhiều lần vẫn an toàn)
-- =====================================================
USE thb_careers;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns
               WHERE table_schema = DATABASE() AND table_name = 'job_requests' AND column_name = 'description') = 0,
  "ALTER TABLE job_requests
     ADD COLUMN description TEXT NULL AFTER quantity,
     ADD COLUMN work_mode ENUM('ONSITE','HYBRID','REMOTE') NULL AFTER description,
     ADD COLUMN contact_person VARCHAR(200) NULL AFTER deadline", 'DO 0');
PREPARE s FROM @ddl; EXECUTE s; DEALLOCATE PREPARE s;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns
               WHERE table_schema = DATABASE() AND table_name = 'weekly_reports' AND column_name = 'needs_revision') = 0,
  'ALTER TABLE weekly_reports ADD COLUMN needs_revision TINYINT(1) NOT NULL DEFAULT 0 AFTER mentor_confirmed', 'DO 0');
PREPARE s FROM @ddl; EXECUTE s; DEALLOCATE PREPARE s;

SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns
               WHERE table_schema = DATABASE() AND table_name = 'evaluations' AND column_name = 'criteria') = 0,
  'ALTER TABLE evaluations ADD COLUMN criteria JSON NULL AFTER score', 'DO 0');
PREPARE s FROM @ddl; EXECUTE s; DEALLOCATE PREPARE s;
