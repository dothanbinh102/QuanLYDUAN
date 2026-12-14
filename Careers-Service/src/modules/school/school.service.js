// Tiện ích dùng trong module Nhà trường: tham số, nhật ký, ngày làm việc, tự chuyển trạng thái.
import { query } from '../../config/db.js';
import { notify } from '../common/notification.routes.js';

// Thông báo lỗi không được làm hỏng thao tác chính (NFR-05)
export const safeNotify = (...args) => notify(...args).catch((e) => console.error('notify lỗi:', e.message));

// Tham số cấu hình (CLAUDE.md quy tắc 5) – đọc từ bảng settings
export async function getSettings() {
  const rows = await query('SELECT `key`, value FROM settings');
  return Object.fromEntries(rows.map((r) => [r.key, Number(r.value)]));
}

// NFR-06: ghi ai, lúc nào, làm gì, lý do. conn = kết nối transaction (nếu có)
export async function audit(conn, actorId, action, entity, entityId, from = null, to = null, reason = null) {
  const sql = `INSERT INTO audit_logs (actor_id, action, entity, entity_id, from_status, to_status, reason)
               VALUES (?,?,?,?,?,?,?)`;
  const params = [actorId, action, entity, entityId, from, to, reason];
  if (conn) await conn.execute(sql, params);
  else await query(sql, params);
}

// Số ngày làm việc (T2–T6) giữa 2 thời điểm, dùng cho BR-04 và chỉ số G2
export function businessDays(from, to) {
  const a = new Date(String(from).replace(' ', 'T'));
  const b = new Date(String(to).replace(' ', 'T'));
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || b <= a) return 0;
  let days = 0;
  const d = new Date(a);
  d.setHours(0, 0, 0, 0);
  const end = new Date(b);
  end.setHours(0, 0, 0, 0);
  while (d < end) {
    d.setDate(d.getDate() + 1);
    const w = d.getDay();
    if (w !== 0 && w !== 6) days += 1;
  }
  return days;
}

// BR-19: cộng n ngày làm việc (T2–T6) vào ngày 'YYYY-MM-DD', trả về 'YYYY-MM-DD'
export function addBusinessDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00`);
  let left = n;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) left -= 1;
  }
  return d.toLocaleDateString('sv-SE');
}

// docs/trang-thai.md mục 5: bài đóng -> đơn chưa kết thúc của bài cũng đóng.
// Chưa có mã "Đã đóng" cho đơn (chờ Hiếu chốt) nên dùng WITHDRAWN như BR-08. Đơn OFFERED giữ nguyên để SV còn xác nhận.
// Trả về user_id các SV bị ảnh hưởng để gọi thông báo SAU khi transaction xong.
export async function closeOpenApplications(conn, postId) {
  const open = "('SUBMITTED','REVIEWING','INTERVIEW')";
  const run = async (sql, p) => (conn ? (await conn.execute(sql, p))[0] : query(sql, p));
  const rows = await run(
    `SELECT DISTINCT s.user_id FROM applications a JOIN students s ON s.id = a.student_id
     WHERE a.post_id = ? AND a.status IN ${open}`, [postId]);
  await run(`UPDATE applications SET status = 'WITHDRAWN' WHERE post_id = ? AND status IN ${open}`, [postId]);
  return rows.map((r) => r.user_id);
}

export const notifyPostClosed = (userIds) => userIds.forEach((u) =>
  safeNotify(u, 'Bài đăng bạn ứng tuyển đã đóng', 'Đơn ứng tuyển của bạn vào bài này được đóng lại.', '/student/applications'));

// BR-05: bài đã xuất bản tự đóng khi quá hạn nộp hoặc đủ số SV đã xác nhận.
// Chạy "lười" mỗi khi nhà trường mở danh sách/dashboard (job hằng ngày do Toàn giữ có thể gọi lại hàm này).
export async function autoClosePosts() {
  const due = await query(
    `SELECT jp.id FROM job_posts jp JOIN job_requests jr ON jr.id = jp.request_id
     WHERE jp.status = 'PUBLISHED' AND (
       jr.deadline < CURDATE() OR
       (SELECT COUNT(*) FROM applications a WHERE a.post_id = jp.id AND a.status = 'ACCEPTED') >= jr.quantity)`);
  for (const { id } of due) {
    await query("UPDATE job_posts SET status = 'CLOSED', closed_at = NOW() WHERE id = ? AND status = 'PUBLISHED'", [id]);
    await audit(null, null, 'AUTO_CLOSE_POST', 'job_post', id, 'PUBLISHED', 'CLOSED', 'BR-05: hết hạn hoặc đủ số lượng');
    notifyPostClosed(await closeOpenApplications(null, id));
  }
}

// Thực tập: Đang thực tập -> Chờ đánh giá khi hết thời gian (docs/trang-thai.md mục 6, bước của Hệ thống)
export async function autoEndInternships() {
  const due = await query(
    `SELECT i.id FROM internships i LEFT JOIN internship_periods p ON p.id = i.period_id
     WHERE i.status = 'ACTIVE' AND COALESCE(i.end_date, p.end_date) < CURDATE()`);
  for (const { id } of due) {
    await query("UPDATE internships SET status = 'PENDING_EVAL' WHERE id = ? AND status = 'ACTIVE'", [id]);
    await audit(null, null, 'AUTO_END_INTERNSHIP', 'internship', id, 'ACTIVE', 'PENDING_EVAL', 'Hết thời gian thực tập');
  }
}

// Xuất CSV (mở được bằng Excel, có BOM để giữ tiếng Việt)
export function toCsv(columns, rows) {
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.map(([, label]) => esc(label)).join(',')];
  for (const r of rows) lines.push(columns.map(([k]) => esc(r[k])).join(','));
  return '﻿' + lines.join('\r\n');
}
