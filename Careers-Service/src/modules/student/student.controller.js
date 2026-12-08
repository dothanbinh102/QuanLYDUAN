import { query, transaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';

async function currentStudent(userId) {
  const [s] = await query('SELECT * FROM students WHERE user_id = ?', [userId]);
  if (!s) throw new AppError('Không tìm thấy hồ sơ sinh viên', 404);
  return s;
}

export async function getProfile(req, res) {
  const [row] = await query(
    `SELECT s.*, u.full_name, u.email FROM students s JOIN users u ON u.id = s.user_id
     WHERE s.user_id = ?`, [req.user.id]);
  res.json(row);
}

export async function updateProfile(req, res) {
  const { phone, skills, cvUrl } = req.body;
  await query('UPDATE students SET phone = ?, skills = ?, cv_url = ? WHERE user_id = ?',
    [phone ?? null, skills ?? null, cvUrl ?? null, req.user.id]);
  res.json({ message: 'Đã lưu hồ sơ' });
}

// Danh sách bài tuyển dụng đang mở (có tìm kiếm)
export async function listPosts(req, res) {
  const kw = `%${req.query.q || ''}%`;
  res.json(await query(
    `SELECT jp.id, jr.title, jr.job_type, jr.quantity, jr.location, jr.deadline,
            jr.requirements, jr.benefits, c.name company_name
     FROM job_posts jp
     JOIN job_requests jr ON jr.id = jp.request_id
     JOIN companies c ON c.id = jr.company_id
     WHERE jp.is_open = 1 AND (jr.title LIKE ? OR c.name LIKE ?)
     ORDER BY jp.published_at DESC`, [kw, kw]));
}

export async function apply(req, res) {
  const s = await currentStudent(req.user.id);
  const { postId, coverLetter } = req.body;
  const r = await query(
    'INSERT INTO applications (post_id, student_id, cover_letter, cv_url) VALUES (?,?,?,?)',
    [postId, s.id, coverLetter || null, s.cv_url]);
  res.status(201).json({ id: r.insertId, message: 'Đã nộp đơn' });
}

export async function myApplications(req, res) {
  const s = await currentStudent(req.user.id);
  res.json(await query(
    `SELECT a.*, jr.title, c.name company_name,
            (SELECT scheduled_at FROM interviews iv WHERE iv.application_id = a.id
             ORDER BY scheduled_at DESC LIMIT 1) interview_at
     FROM applications a
     JOIN job_posts jp ON jp.id = a.post_id
     JOIN job_requests jr ON jr.id = jp.request_id
     JOIN companies c ON c.id = jr.company_id
     WHERE a.student_id = ? ORDER BY a.created_at DESC`, [s.id]));
}

export async function withdraw(req, res) {
  const s = await currentStudent(req.user.id);
  const r = await query(
    `UPDATE applications SET status = 'WITHDRAWN'
     WHERE id = ? AND student_id = ? AND status IN ('SUBMITTED','REVIEWING')`,
    [req.params.id, s.id]);
  if (!r.affectedRows) throw new AppError('Không thể rút đơn ở trạng thái hiện tại');
  res.json({ message: 'Đã rút đơn' });
}

// SV chấp nhận offer -> tạo nơi thực tập
export async function acceptOffer(req, res) {
  const s = await currentStudent(req.user.id);
  await transaction(async (c) => {
    const [[app]] = await c.execute(
      `SELECT a.id, jr.company_id, jr.period_id FROM applications a
       JOIN job_posts jp ON jp.id = a.post_id JOIN job_requests jr ON jr.id = jp.request_id
       WHERE a.id = ? AND a.student_id = ? AND a.status = 'OFFERED'`, [req.params.id, s.id]);
    if (!app) throw new AppError('Đơn chưa được nhận');
    await c.execute("UPDATE applications SET status = 'ACCEPTED' WHERE id = ?", [app.id]);
    await c.execute(
      `INSERT INTO internships (student_id, period_id, application_id, company_id, source, status)
       VALUES (?,?,?,?, 'SYSTEM', 'ACTIVE')`, [s.id, app.period_id, app.id, app.company_id]);
  });
  res.json({ message: 'Đã xác nhận nơi thực tập' });
}

// Khai báo thực tập ngoài hệ thống -> chờ trường xác nhận
export async function declareExternal(req, res) {
  const s = await currentStudent(req.user.id);
  const { companyName, startDate, endDate } = req.body;
  if (!companyName) throw new AppError('Nhập tên doanh nghiệp');
  await query(
    `INSERT INTO internships (student_id, period_id, external_company_name, start_date, end_date, source)
     VALUES (?,?,?,?,?, 'EXTERNAL')`, [s.id, s.period_id, companyName, startDate || null, endDate || null]);
  res.status(201).json({ message: 'Đã gửi, chờ nhà trường xác nhận' });
}

export async function submitWeeklyReport(req, res) {
  const s = await currentStudent(req.user.id);
  const [it] = await query("SELECT id FROM internships WHERE student_id = ? AND status = 'ACTIVE'", [s.id]);
  if (!it) throw new AppError('Bạn chưa có nơi thực tập đang hoạt động');
  const { weekNo, content, fileUrl } = req.body;
  await query('INSERT INTO weekly_reports (internship_id, week_no, content, file_url) VALUES (?,?,?,?)',
    [it.id, weekNo, content, fileUrl || null]);
  res.status(201).json({ message: 'Đã nộp báo cáo tuần' });
}
