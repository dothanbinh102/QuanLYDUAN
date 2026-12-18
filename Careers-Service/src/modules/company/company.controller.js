import { query, transaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { notify } from '../common/notification.routes.js';

// Thời lượng một buổi phỏng vấn để kiểm tra trùng giờ (FR-11) – tham số, không viết cứng
const INTERVIEW_SLOT_MINUTES = Number(process.env.INTERVIEW_SLOT_MINUTES || 60);

// Thông báo không được làm hỏng thao tác chính (NFR-05)
const safeNotify = (...args) => notify(...args).catch((e) => console.error('notify lỗi:', e.message));

async function companyId(userId) {
  const [u] = await query('SELECT company_id FROM users WHERE id = ?', [userId]);
  if (!u?.company_id) throw new AppError('Tài khoản chưa gắn doanh nghiệp', 403);
  return u.company_id;
}

// BR-16: HR chỉ thao tác đơn nộp vào bài của doanh nghiệp mình.
// Không tồn tại -> 404; thuộc doanh nghiệp khác -> 403. Khóa dòng khi chạy trong transaction.
async function lockApplicationForHr(conn, appId, cid) {
  const [[app]] = await conn.execute(
    `SELECT a.id, a.status, a.student_id, s.user_id student_user_id, jr.company_id, jr.title
     FROM applications a
     JOIN job_posts jp ON jp.id = a.post_id
     JOIN job_requests jr ON jr.id = jp.request_id
     JOIN students s ON s.id = a.student_id
     WHERE a.id = ? FOR UPDATE`, [appId]);
  if (!app) throw new AppError('Không tìm thấy đơn', 404);
  if (app.company_id !== cid) throw new AppError('Không có quyền với đơn này', 403);
  return app;
}

export async function getProfile(req, res) {
  const [c] = await query('SELECT * FROM companies WHERE id = ?', [await companyId(req.user.id)]);
  res.json(c);
}

export async function updateProfile(req, res) {
  const { name, address, website, description } = req.body;
  if (!name || !String(name).trim()) throw new AppError('Nhập tên doanh nghiệp');
  await query('UPDATE companies SET name = ?, address = ?, website = ?, description = ? WHERE id = ?',
    [String(name).trim(), address ?? null, website ?? null, description ?? null, await companyId(req.user.id)]);
  res.json({ message: 'Đã lưu' });
}

export async function listJobRequests(req, res) {
  res.json(await query('SELECT * FROM job_requests WHERE company_id = ? ORDER BY created_at DESC',
    [await companyId(req.user.id)]));
}

const JOB_TYPES = ['INTERNSHIP', 'FULLTIME'];
const isBlank = (v) => v == null || String(v).trim() === '';
const todayLocal = () => new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD theo giờ máy chủ

// FR-05
export async function createJobRequest(req, res) {
  const cid = await companyId(req.user.id);
  const [co] = await query('SELECT verify_status FROM companies WHERE id = ?', [cid]);
  // BR-01: chỉ DN đã xác minh mới gửi được yêu cầu
  if (co?.verify_status !== 'VERIFIED') throw new AppError('Doanh nghiệp chưa được nhà trường xác minh', 403);

  const { title, jobType, quantity, requirements, benefits, location, deadline, periodId } = req.body;

  // BR-03: kiểm tra các trường bắt buộc mà CSDL hiện có cột.
  // Chưa có cột: mô tả, hình thức, người liên hệ (đã báo Bình).
  const missing = [];
  if (isBlank(title)) missing.push('vị trí');
  if (!JOB_TYPES.includes(jobType)) missing.push('loại cơ hội');
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1) missing.push('số lượng (số nguyên ≥ 1)');
  if (isBlank(requirements)) missing.push('yêu cầu');
  if (isBlank(benefits)) missing.push('phụ cấp (có thể ghi "Thỏa thuận")');
  if (isBlank(location)) missing.push('địa điểm');
  if (isBlank(deadline) || !/^\d{4}-\d{2}-\d{2}$/.test(deadline) || Number.isNaN(Date.parse(deadline))) {
    missing.push('hạn nộp');
  }
  if (missing.length) throw new AppError(`Thiếu hoặc sai: ${missing.join(', ')}`);
  if (String(title).trim().length > 200 || String(location).length > 200) {
    throw new AppError('Vị trí và địa điểm tối đa 200 ký tự');
  }
  if (deadline < todayLocal()) throw new AppError('Hạn nộp phải từ hôm nay trở đi');

  const r = await query(
    `INSERT INTO job_requests (company_id, period_id, title, job_type, quantity, requirements, benefits, location, deadline)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [cid, periodId || null, String(title).trim(), jobType, qty, requirements, benefits, location, deadline]);

  // US-01: nhà trường nhận thông báo khi có yêu cầu mới
  const school = await query("SELECT id FROM users WHERE role = 'SCHOOL' AND is_active = 1");
  school.forEach((u) => safeNotify(u.id, 'Có yêu cầu tuyển dụng mới', String(title).trim(), '/school/job-requests'));

  res.status(201).json({ id: r.insertId, message: 'Đã gửi yêu cầu, chờ trường duyệt' });
}

export async function listApplicants(req, res) {
  res.json(await query(
    `SELECT a.*, jr.title, u.full_name student_name, s.student_code, s.major, s.skills
     FROM applications a
     JOIN job_posts jp ON jp.id = a.post_id
     JOIN job_requests jr ON jr.id = jp.request_id
     JOIN students s ON s.id = a.student_id
     JOIN users u ON u.id = s.user_id
     WHERE jr.company_id = ? AND a.status <> 'WITHDRAWN'
     ORDER BY a.created_at DESC`, [await companyId(req.user.id)]));
}

// Bước chuyển HR được làm qua API này (docs/trang-thai.md mục 4).
// Đang xét -> Mời phỏng vấn đi qua scheduleInterview vì phải kèm lịch (FR-11).
const HR_TRANSITIONS = {
  SUBMITTED: ['REVIEWING'],
  REVIEWING: ['OFFERED', 'REJECTED'],
  INTERVIEW: ['OFFERED', 'REJECTED'],
};
const RESULT_TEXT = { OFFERED: 'Bạn đã trúng tuyển', REJECTED: 'Đơn của bạn không đạt' };

// FR-10, FR-12 (gửi kết quả)
export async function updateApplicationStatus(req, res) {
  const { status } = req.body;
  if (status === 'INTERVIEW') throw new AppError('Mời phỏng vấn bằng chức năng đặt lịch phỏng vấn');
  if (!['REVIEWING', 'OFFERED', 'REJECTED'].includes(status)) throw new AppError('Trạng thái không hợp lệ');
  const cid = await companyId(req.user.id);

  const app = await transaction(async (conn) => {
    const a = await lockApplicationForHr(conn, req.params.id, cid);
    if (!HR_TRANSITIONS[a.status]?.includes(status)) {
      throw new AppError(`Không thể chuyển đơn từ ${a.status} sang ${status}`, 409);
    }
    await conn.execute('UPDATE applications SET status = ? WHERE id = ?', [status, a.id]);
    return a;
  });

  if (RESULT_TEXT[status]) {
    safeNotify(app.student_user_id, RESULT_TEXT[status], app.title, '/student/applications');
  }
  res.json({ message: 'Đã cập nhật' });
}

const pad = (n) => String(n).padStart(2, '0');
const toMysqlDateTime = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`;

// FR-11: đặt lịch phỏng vấn, kiểm tra trùng giờ của sinh viên
export async function scheduleInterview(req, res) {
  const { scheduledAt, mode = 'ONLINE', location, note } = req.body;
  const when = scheduledAt ? new Date(scheduledAt) : null;
  if (!when || Number.isNaN(when.getTime())) throw new AppError('Chọn thời gian phỏng vấn');
  if (when <= new Date()) throw new AppError('Thời gian phỏng vấn phải ở tương lai');
  if (!['ONLINE', 'OFFLINE'].includes(mode)) throw new AppError('Hình thức phỏng vấn không hợp lệ');
  if (String(location || '').length > 255 || String(note || '').length > 255) {
    throw new AppError('Địa điểm và ghi chú tối đa 255 ký tự');
  }
  const at = toMysqlDateTime(when);
  const cid = await companyId(req.user.id);

  const app = await transaction(async (conn) => {
    const a = await lockApplicationForHr(conn, req.params.id, cid);
    // Chỉ Đang xét -> Mời phỏng vấn; đơn đang ở Mời phỏng vấn được thêm vòng
    if (!['REVIEWING', 'INTERVIEW'].includes(a.status)) {
      throw new AppError(`Không thể mời phỏng vấn đơn ở trạng thái ${a.status}`, 409);
    }
    // Khóa sinh viên để 2 HR không đặt trùng giờ cùng lúc
    await conn.execute('SELECT id FROM students WHERE id = ? FOR UPDATE', [a.student_id]);
    const [[clash]] = await conn.execute(
      `SELECT iv.scheduled_at FROM interviews iv
       JOIN applications ap ON ap.id = iv.application_id
       WHERE ap.student_id = ? AND iv.result = 'PENDING'
         AND ap.status NOT IN ('REJECTED','WITHDRAWN','DECLINED','CLOSED')
         AND ABS(TIMESTAMPDIFF(MINUTE, iv.scheduled_at, ?)) < ?
       LIMIT 1`, [a.student_id, at, INTERVIEW_SLOT_MINUTES]);
    if (clash) throw new AppError(`Sinh viên đã có lịch phỏng vấn lúc ${clash.scheduled_at}`, 409);

    await conn.execute(
      'INSERT INTO interviews (application_id, scheduled_at, mode, location, note) VALUES (?,?,?,?,?)',
      [a.id, at, mode, location || null, note || null]);
    if (a.status === 'REVIEWING') {
      await conn.execute("UPDATE applications SET status = 'INTERVIEW' WHERE id = ?", [a.id]);
    }
    return a;
  });

  safeNotify(app.student_user_id, 'Bạn được mời phỏng vấn', `${app.title} – ${at}`, '/student/applications');
  res.status(201).json({ message: 'Đã đặt lịch' });
}

// Mentor: báo cáo tuần của SV mình phụ trách (BR-13)
export async function mentorReports(req, res) {
  res.json(await query(
    `SELECT wr.*, u.full_name student_name FROM weekly_reports wr
     JOIN internships i ON i.id = wr.internship_id
     JOIN students s ON s.id = i.student_id JOIN users u ON u.id = s.user_id
     WHERE i.mentor_user_id = ? ORDER BY wr.submitted_at DESC`, [req.user.id]));
}

// FR-18, BR-13: mentor chỉ xác nhận báo cáo của SV mình kèm
export async function mentorConfirmReport(req, res) {
  const [wr] = await query(
    `SELECT wr.id, wr.mentor_confirmed, i.mentor_user_id FROM weekly_reports wr
     JOIN internships i ON i.id = wr.internship_id WHERE wr.id = ?`, [req.params.id]);
  if (!wr) throw new AppError('Không tìm thấy báo cáo', 404);
  if (wr.mentor_user_id !== req.user.id) throw new AppError('Không có quyền với báo cáo này', 403);
  if (wr.mentor_confirmed) throw new AppError('Báo cáo đã được xác nhận', 409);
  if (String(req.body.note || '').length > 255) throw new AppError('Ghi chú tối đa 255 ký tự');
  await query('UPDATE weekly_reports SET mentor_confirmed = 1, mentor_note = ? WHERE id = ?',
    [req.body.note || null, wr.id]);
  res.json({ message: 'Đã xác nhận' });
}
