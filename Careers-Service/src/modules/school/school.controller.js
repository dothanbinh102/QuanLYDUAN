import { query, transaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';

// Dashboard
export async function dashboard(req, res) {
  const [[s], [c], [p], [i]] = await Promise.all([
    query('SELECT COUNT(*) total FROM students'),
    query("SELECT COUNT(*) total FROM companies WHERE verify_status = 'VERIFIED'"),
    query("SELECT COUNT(*) total FROM job_requests WHERE status = 'PENDING'"),
    query("SELECT COUNT(*) total FROM internships WHERE status IN ('ACTIVE','COMPLETED')"),
  ]);
  res.json({ students: s.total, companies: c.total, pendingRequests: p.total, placed: i.total });
}

// Đợt thực tập
export const listPeriods = async (req, res) =>
  res.json(await query('SELECT * FROM internship_periods ORDER BY start_date DESC'));

export async function createPeriod(req, res) {
  const { name, startDate, endDate } = req.body;
  if (!name || !startDate || !endDate) throw new AppError('Thiếu tên hoặc ngày');
  const r = await query('INSERT INTO internship_periods (name, start_date, end_date) VALUES (?,?,?)',
    [name, startDate, endDate]);
  res.status(201).json({ id: r.insertId });
}

// Doanh nghiệp: xác minh
export async function listCompanies(req, res) {
  const { status } = req.query;
  const sql = 'SELECT * FROM companies' + (status ? ' WHERE verify_status = ?' : '') + ' ORDER BY created_at DESC';
  res.json(await query(sql, status ? [status] : []));
}

export async function verifyCompany(req, res) {
  const { status } = req.body; // VERIFIED | REJECTED
  if (!['VERIFIED', 'REJECTED'].includes(status)) throw new AppError('Trạng thái không hợp lệ');
  await query('UPDATE companies SET verify_status = ? WHERE id = ?', [status, req.params.id]);
  res.json({ message: 'Đã cập nhật' });
}

// Yêu cầu tuyển dụng: duyệt -> tự tạo bài đăng
export async function listJobRequests(req, res) {
  res.json(await query(
    `SELECT jr.*, c.name company_name FROM job_requests jr
     JOIN companies c ON c.id = jr.company_id ORDER BY jr.created_at DESC`));
}

export async function reviewJobRequest(req, res) {
  const { status, note } = req.body; // APPROVED | REJECTED
  if (!['APPROVED', 'REJECTED'].includes(status)) throw new AppError('Trạng thái không hợp lệ');
  await transaction(async (c) => {
    await c.execute('UPDATE job_requests SET status = ?, review_note = ? WHERE id = ?',
      [status, note || null, req.params.id]);
    if (status === 'APPROVED') {
      await c.execute('INSERT IGNORE INTO job_posts (request_id) VALUES (?)', [req.params.id]);
    }
  });
  res.json({ message: 'Đã duyệt' });
}

// Phân công GVHD
export async function assignLecturer(req, res) {
  const { lecturerId } = req.body;
  await query('UPDATE internships SET lecturer_id = ? WHERE id = ?', [lecturerId, req.params.id]);
  res.json({ message: 'Đã phân công' });
}

// Xác nhận nơi thực tập ngoài hệ thống
export async function confirmInternship(req, res) {
  await query("UPDATE internships SET status = 'ACTIVE' WHERE id = ? AND status = 'PENDING_CONFIRM'",
    [req.params.id]);
  res.json({ message: 'Đã xác nhận' });
}

export async function listInternships(req, res) {
  res.json(await query(
    `SELECT i.*, u.full_name student_name, s.student_code,
            COALESCE(c.name, i.external_company_name) company_name
     FROM internships i
     JOIN students s ON s.id = i.student_id
     JOIN users u ON u.id = s.user_id
     LEFT JOIN companies c ON c.id = i.company_id
     ORDER BY i.created_at DESC`));
}
