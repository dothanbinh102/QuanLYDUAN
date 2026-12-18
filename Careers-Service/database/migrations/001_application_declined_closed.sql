-- =====================================================
-- Migration 001 (người giữ CSDL: Bình) – 2026-12-18
-- Đơn ứng tuyển: thêm mã DECLINED (SV từ chối) và CLOSED (Đã đóng).
-- "Đã nhận việc" KHÔNG thêm mã: lưu ACCEPTED trên bài job_type = 'FULLTIME' (BR-17).
-- Chạy: npm run db:migrate   (chạy lại nhiều lần vẫn an toàn)
-- =====================================================
USE thb_careers;

-- 1. Mở rộng enum (giữ nguyên mọi giá trị cũ)
ALTER TABLE applications MODIFY status
  ENUM('SUBMITTED','REVIEWING','INTERVIEW','OFFERED','REJECTED','WITHDRAWN','ACCEPTED','DECLINED','CLOSED')
  NOT NULL DEFAULT 'SUBMITTED';

-- 2. Trước đây hệ thống tạm dùng WITHDRAWN cho đơn bị đóng tự động.
--    Đơn WITHDRAWN mà SV KHÔNG tự rút (không có nhật ký APPLICATION_WITHDRAW) -> CLOSED.
UPDATE applications a
SET a.status = 'CLOSED'
WHERE a.status = 'WITHDRAWN'
  AND NOT EXISTS (SELECT 1 FROM audit_logs al
                  WHERE al.entity = 'applications' AND al.entity_id = a.id
                    AND al.action = 'APPLICATION_WITHDRAW');

-- 3. Sửa nhật ký cũ cho khớp mã mới
UPDATE audit_logs SET to_status = 'CLOSED'
WHERE entity = 'applications' AND action = 'APPLICATION_CLOSE_OTHER' AND to_status = 'WITHDRAWN';
