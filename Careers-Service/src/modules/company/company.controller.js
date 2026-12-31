import bcrypt from 'bcryptjs';
import { query, transaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { audit, safeNotify } from '../school/school.service.js';
import { EVALUATION_CRITERIA, parseScore } from './evaluation.criteria.js';

// Thời lượng một buổi phỏng vấn để kiểm tra trùng giờ (FR-11) – tham số, không viết cứng
const INTERVIEW_SLOT_MINUTES = Number(process.env.INTERVIEW_SLOT_MINUTES || 60);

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

const isBlank = (v) => v == null || String(v).trim() === '';
const text = (v) => (isBlank(v) ? null : String(v).trim());
// Cột TEXT của MySQL chỉ chứa 65.535 byte: chặn trước để báo lỗi rõ thay vì 500
const MAX_TEXT = 5000;
const checkText = (v, label) => {
  if (v != null && typeof v !== 'string') throw new AppError(`${label} không hợp lệ`);
  if ((v ?? '').trim().length > MAX_TEXT) throw new AppError(`${label} tối đa ${MAX_TEXT} ký tự`);
};

async function notifySchool(title, body, link) {
  const school = await query("SELECT id FROM users WHERE role = 'SCHOOL' AND is_active = 1");
  school.forEach((u) => safeNotify(u.id, title, body, link));
}

// FR-04: sửa hồ sơ. Mã số thuế là căn cứ xác minh (BR-01) nên chỉ sửa được khi chưa xác minh xong.
export async function updateProfile(req, res) {
  const { name, address, website, description, taxCode } = req.body;
  if (isBlank(name)) throw new AppError('Nhập tên doanh nghiệp');
  if (String(name).trim().length > 200) throw new AppError('Tên doanh nghiệp tối đa 200 ký tự');
  if (address != null && String(address).trim().length > 255) throw new AppError('Địa chỉ tối đa 255 ký tự');
  if (website != null && String(website).trim().length > 150) throw new AppError('Website tối đa 150 ký tự');
  if (taxCode != null && String(taxCode).trim().length > 20) throw new AppError('Mã số thuế tối đa 20 ký tự');
  checkText(description, 'Giới thiệu');
  const cid = await companyId(req.user.id);
  await query(
    `UPDATE companies SET name = ?, address = ?, website = ?, description = ?,
       tax_code = IF(verify_status IN ('PENDING','NEED_INFO') AND ? = 1, ?, tax_code) WHERE id = ?`,
    [String(name).trim(), text(address), text(website), text(description),
      taxCode === undefined ? 0 : 1, text(taxCode), cid]);
  res.json({ message: 'Đã lưu' });
}

// FR-04: Cần bổ sung -> Chờ xác minh (docs/trang-thai.md mục 1)
export async function resubmitProfile(req, res) {
  const cid = await companyId(req.user.id);
  const name = await transaction(async (conn) => {
    const [[co]] = await conn.execute('SELECT name, verify_status FROM companies WHERE id = ? FOR UPDATE', [cid]);
    if (co.verify_status !== 'NEED_INFO') throw new AppError('Chỉ gửi lại được khi nhà trường yêu cầu bổ sung', 409);
    await conn.execute("UPDATE companies SET verify_status = 'PENDING' WHERE id = ?", [cid]);
    await audit(conn, req.user.id, 'COMPANY_RESUBMIT', 'company', cid, 'NEED_INFO', 'PENDING');
    return co.name;
  });
  await notifySchool('Doanh nghiệp đã bổ sung hồ sơ', name, '/school/companies');
  res.json({ message: 'Đã gửi lại, chờ nhà trường xác minh' });
}

export async function listJobRequests(req, res) {
  res.json(await query('SELECT * FROM job_requests WHERE company_id = ? ORDER BY created_at DESC, id DESC',
    [await companyId(req.user.id)]));
}

const JOB_TYPES = ['INTERNSHIP', 'FULLTIME'];
const WORK_MODES = ['ONSITE', 'HYBRID', 'REMOTE'];
const todayLocal = () => new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD theo giờ máy chủ
// So lại chuỗi để loại ngày không có thật như 30/02
const isDate = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
};
const MAX_QUANTITY = 9999;

// Đọc form yêu cầu tuyển dụng. submit = true: kiểm tra đủ trường (BR-03); lưu nháp thì chưa kiểm tra đủ.
function readJobRequest(body, submit) {
  const { title, jobType, workMode, deadline, periodId } = body;
  const qty = Number(body.quantity);
  const qtyOk = Number.isInteger(qty) && qty >= 1 && qty <= MAX_QUANTITY;
  if (submit) {
    const missing = [];
    if (isBlank(title)) missing.push('vị trí');
    if (!JOB_TYPES.includes(jobType)) missing.push('loại cơ hội');
    if (!qtyOk) missing.push(`số lượng (số nguyên từ 1 đến ${MAX_QUANTITY})`);
    if (isBlank(body.description)) missing.push('mô tả');
    if (isBlank(body.requirements)) missing.push('yêu cầu');
    if (!WORK_MODES.includes(workMode)) missing.push('hình thức');
    if (isBlank(body.location)) missing.push('địa điểm');
    if (isBlank(body.benefits)) missing.push('phụ cấp (có thể ghi "Thỏa thuận")');
    if (!isDate(deadline)) missing.push('hạn nộp');
    if (isBlank(body.contactPerson)) missing.push('người liên hệ');
    if (missing.length) throw new AppError(`Thiếu hoặc sai: ${missing.join(', ')}`);
    if (deadline < todayLocal()) throw new AppError('Hạn nộp phải từ hôm nay trở đi');
  }
  for (const [v, label] of [[title, 'Vị trí'], [body.location, 'Địa điểm'], [body.contactPerson, 'Người liên hệ']]) {
    if (String(v ?? '').trim().length > 200) throw new AppError(`${label} tối đa 200 ký tự`);
  }
  checkText(body.description, 'Mô tả');
  checkText(body.requirements, 'Yêu cầu');
  checkText(body.benefits, 'Phụ cấp');
  // Thứ tự khớp REQUEST_COLUMNS
  return [periodId || null, text(title) ?? '', JOB_TYPES.includes(jobType) ? jobType : 'INTERNSHIP', qtyOk ? qty : 1,
    text(body.description), WORK_MODES.includes(workMode) ? workMode : null, text(body.requirements),
    text(body.benefits), text(body.location), isDate(deadline) ? deadline : null, text(body.contactPerson)];
}
const REQUEST_COLUMNS = ['period_id', 'title', 'job_type', 'quantity', 'description', 'work_mode', 'requirements',
  'benefits', 'location', 'deadline', 'contact_person'];

// BR-01: chỉ DN đã xác minh mới gửi được yêu cầu (lưu nháp thì được)
async function requireVerified(cid) {
  const [co] = await query('SELECT verify_status FROM companies WHERE id = ?', [cid]);
  if (co?.verify_status !== 'VERIFIED') throw new AppError('Doanh nghiệp chưa được nhà trường xác minh', 403);
}
async function checkPeriod(periodId) {
  if (periodId == null) return;
  const [p] = await query('SELECT id FROM internship_periods WHERE id = ?', [periodId]);
  if (!p) throw new AppError('Đợt thực tập không tồn tại');
}
const notifyNewRequest = (title) => notifySchool('Có yêu cầu tuyển dụng mới', title, '/school/job-requests'); // US-01

// FR-05: tạo yêu cầu; draft = true thì lưu Nháp
export async function createJobRequest(req, res) {
  const cid = await companyId(req.user.id);
  const submit = req.body.draft !== true;
  if (submit) await requireVerified(cid);
  const values = readJobRequest(req.body, submit);
  await checkPeriod(values[0]);
  const status = submit ? 'SUBMITTED' : 'DRAFT';

  const id = await transaction(async (conn) => {
    const [r] = await conn.execute(
      `INSERT INTO job_requests (company_id, status, ${REQUEST_COLUMNS.join(', ')})
       VALUES (?,?,${REQUEST_COLUMNS.map(() => '?').join(',')})`, [cid, status, ...values]);
    await audit(conn, req.user.id, submit ? 'REQUEST_SUBMIT' : 'REQUEST_DRAFT', 'job_request', r.insertId, null, status);
    return r.insertId;
  });
  if (submit) await notifyNewRequest(values[1]);
  res.status(201).json({ id, message: submit ? 'Đã gửi yêu cầu, chờ trường duyệt' : 'Đã lưu nháp' });
}

// FR-05: sửa yêu cầu Nháp / Cần bổ sung. draft = true: chỉ lưu, giữ trạng thái; ngược lại chuyển Đã gửi.
export async function updateJobRequest(req, res) {
  const cid = await companyId(req.user.id);
  const submit = req.body.draft !== true;
  if (submit) await requireVerified(cid);
  await checkPeriod(req.body.periodId || null);

  const values = await transaction(async (conn) => {
    const [[jr]] = await conn.execute(
      'SELECT id, company_id, status, period_id FROM job_requests WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!jr) throw new AppError('Không tìm thấy yêu cầu', 404);
    if (jr.company_id !== cid) throw new AppError('Không có quyền với yêu cầu này', 403); // BR-16
    if (!['DRAFT', 'NEED_INFO'].includes(jr.status)) {
      throw new AppError(`Không sửa được yêu cầu ở trạng thái ${jr.status}`, 409);
    }
    const v = readJobRequest({ periodId: jr.period_id, ...req.body }, submit);
    const to = submit ? 'SUBMITTED' : jr.status;
    // submitted_at tính lại từ lần gửi này để đếm hạn phản hồi (BR-04)
    await conn.execute(
      `UPDATE job_requests SET status = ?, submitted_at = IF(? = 'SUBMITTED', NOW(), submitted_at),
         ${REQUEST_COLUMNS.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [to, to, ...v, jr.id]);
    if (submit) await audit(conn, req.user.id, 'REQUEST_SUBMIT', 'job_request', jr.id, jr.status, to);
    return v;
  });
  if (submit) await notifyNewRequest(values[1]);
  res.json({ message: submit ? 'Đã gửi yêu cầu, chờ trường duyệt' : 'Đã lưu' });
}

export async function listApplicants(req, res) {
  res.json(await query(
    `SELECT a.*, COALESCE(jp.title, jr.title) title, jr.job_type, u.full_name student_name, s.student_code, s.major, s.skills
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
    await audit(conn, req.user.id, 'APPLICATION_REVIEW', 'applications', a.id, a.status, status);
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
  const { scheduledAt, mode = 'ONLINE' } = req.body;
  checkText(req.body.location, 'Địa điểm');
  checkText(req.body.note, 'Ghi chú');
  const location = text(req.body.location);
  const note = text(req.body.note);
  const when = scheduledAt ? new Date(scheduledAt) : null;
  if (!when || Number.isNaN(when.getTime())) throw new AppError('Chọn thời gian phỏng vấn');
  if (when.getFullYear() > 9999) throw new AppError('Thời gian phỏng vấn không hợp lệ');
  if (when <= new Date()) throw new AppError('Thời gian phỏng vấn phải ở tương lai');
  if (!['ONLINE', 'OFFLINE'].includes(mode)) throw new AppError('Hình thức phỏng vấn không hợp lệ');
  if ((location || '').length > 255 || (note || '').length > 255) {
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
         AND ap.status NOT IN ('REJECTED','WITHDRAWN','DECLINED','CLOSED','OFFERED','ACCEPTED')
         AND ABS(TIMESTAMPDIFF(MINUTE, iv.scheduled_at, ?)) < ?
       LIMIT 1`, [a.student_id, at, INTERVIEW_SLOT_MINUTES]);
    if (clash) throw new AppError(`Sinh viên đã có lịch phỏng vấn lúc ${clash.scheduled_at}`, 409);

    await conn.execute(
      'INSERT INTO interviews (application_id, scheduled_at, mode, location, note) VALUES (?,?,?,?,?)',
      [a.id, at, mode, location, note]);
    if (a.status === 'REVIEWING') {
      await conn.execute("UPDATE applications SET status = 'INTERVIEW' WHERE id = ?", [a.id]);
      await audit(conn, req.user.id, 'APPLICATION_INTERVIEW', 'applications', a.id, a.status, 'INTERVIEW', `Phỏng vấn lúc ${at}`);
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

// BR-13: mentor chỉ xử lý báo cáo của SV mình kèm. Khóa dòng để không vừa xác nhận vừa yêu cầu bổ sung.
async function reviewReport(req, apply) {
  return transaction(async (conn) => {
    const [[wr]] = await conn.execute(
      `SELECT wr.id, wr.week_no, wr.mentor_confirmed, i.mentor_user_id, s.user_id student_user_id
       FROM weekly_reports wr JOIN internships i ON i.id = wr.internship_id
       JOIN students s ON s.id = i.student_id WHERE wr.id = ? FOR UPDATE`, [req.params.id]);
    if (!wr) throw new AppError('Không tìm thấy báo cáo', 404);
    if (wr.mentor_user_id !== req.user.id) throw new AppError('Không có quyền với báo cáo này', 403);
    if (wr.mentor_confirmed) throw new AppError('Báo cáo đã được xác nhận', 409);
    await apply(conn, wr);
    return wr;
  });
}
const readNote = (body) => {
  const note = text(body.note);
  if (note && note.length > 255) throw new AppError('Ghi chú tối đa 255 ký tự');
  return note;
};

// FR-18
export async function mentorConfirmReport(req, res) {
  const note = readNote(req.body);
  await reviewReport(req, (conn, wr) => conn.execute(
    'UPDATE weekly_reports SET mentor_confirmed = 1, needs_revision = 0, mentor_note = ? WHERE id = ?', [note, wr.id]));
  res.json({ message: 'Đã xác nhận' });
}

// FR-18: yêu cầu bổ sung, bắt buộc nêu nội dung cần bổ sung
export async function mentorRequestRevision(req, res) {
  const note = readNote(req.body);
  if (!note) throw new AppError('Nhập nội dung cần bổ sung');
  const wr = await reviewReport(req, (conn, r) => conn.execute(
    'UPDATE weekly_reports SET needs_revision = 1, mentor_note = ? WHERE id = ?', [note, r.id]));
  safeNotify(wr.student_user_id, `Mentor yêu cầu bổ sung báo cáo tuần ${wr.week_no}`, note, '/student/reports');
  res.json({ message: 'Đã yêu cầu bổ sung' });
}

// ---------------- HR: lịch phỏng vấn (FR-11) ----------------
export async function listInterviews(req, res) {
  res.json(await query(
    `SELECT iv.id, iv.application_id, iv.scheduled_at, iv.mode, iv.location, iv.note, iv.result,
            a.status app_status, COALESCE(jp.title, jr.title) title, jr.job_type, u.full_name student_name, s.student_code
     FROM interviews iv
     JOIN applications a ON a.id = iv.application_id
     JOIN job_posts jp ON jp.id = a.post_id
     JOIN job_requests jr ON jr.id = jp.request_id
     JOIN students s ON s.id = a.student_id
     JOIN users u ON u.id = s.user_id
     WHERE jr.company_id = ?
     ORDER BY iv.scheduled_at DESC`, [await companyId(req.user.id)]));
}

// ---------------- HR: tài khoản mentor (BR-20) ----------------
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = Number(process.env.MIN_PASSWORD_LENGTH || 8);

export async function listMentors(req, res) {
  res.json(await query(
    `SELECT id, email, full_name, is_active, created_at FROM users
     WHERE role = 'MENTOR' AND company_id = ? ORDER BY full_name`, [await companyId(req.user.id)]));
}

// BR-20: HR tạo tài khoản mentor cho chính doanh nghiệp mình
export async function createMentor(req, res) {
  const cid = await companyId(req.user.id);
  const email = String(req.body.email || '').trim().toLowerCase();
  const fullName = String(req.body.fullName || '').trim();
  const password = String(req.body.password || '');
  if (!EMAIL_RE.test(email) || email.length > 120) throw new AppError('Email không hợp lệ');
  if (!fullName || fullName.length > 120) throw new AppError('Nhập họ tên (tối đa 120 ký tự)');
  if (password.length < MIN_PASSWORD) throw new AppError(`Mật khẩu tối thiểu ${MIN_PASSWORD} ký tự`);
  if (Buffer.byteLength(password, 'utf8') > 72) throw new AppError('Mật khẩu tối đa 72 byte'); // giới hạn của bcrypt
  const hash = await bcrypt.hash(password, 10);
  // Email trùng -> ER_DUP_ENTRY -> 409 (errorHandler)
  const r = await query(
    "INSERT INTO users (email, password_hash, full_name, role, company_id) VALUES (?,?,?, 'MENTOR', ?)",
    [email, hash, fullName, cid]);
  res.status(201).json({ id: r.insertId, message: 'Đã tạo tài khoản mentor' });
}

// BR-20: HR khóa / mở khóa mentor của doanh nghiệp mình; dữ liệu giữ nguyên
export async function setMentorActive(req, res) {
  if (typeof req.body.active !== 'boolean') throw new AppError('Thiếu trạng thái khóa');
  const cid = await companyId(req.user.id);
  const [m] = await query('SELECT id, role, company_id FROM users WHERE id = ?', [req.params.id]);
  if (!m || m.role !== 'MENTOR') throw new AppError('Không tìm thấy mentor', 404);
  if (m.company_id !== cid) throw new AppError('Không có quyền với tài khoản này', 403);
  await query('UPDATE users SET is_active = ? WHERE id = ?', [req.body.active ? 1 : 0, m.id]);
  res.json({ message: req.body.active ? 'Đã mở khóa' : 'Đã khóa' });
}

// ---------------- HR: thực tập sinh (FR-16) ----------------
export async function listInterns(req, res) {
  res.json(await query(
    `SELECT i.id, i.status, COALESCE(i.start_date, p.start_date) start_date, COALESCE(i.end_date, p.end_date) end_date, i.mentor_user_id, mu.full_name mentor_name,
            u.full_name student_name, s.student_code, s.major, COALESCE(i.position, jr.title) position,
            ev.score company_score, ev.criteria company_criteria, ev.comment company_comment, ev.created_at evaluated_at
     FROM internships i
     JOIN students s ON s.id = i.student_id
     JOIN users u ON u.id = s.user_id
     LEFT JOIN users mu ON mu.id = i.mentor_user_id
     LEFT JOIN internship_periods p ON p.id = i.period_id
     LEFT JOIN applications a ON a.id = i.application_id
     LEFT JOIN job_posts jp ON jp.id = a.post_id
     LEFT JOIN job_requests jr ON jr.id = jp.request_id
     LEFT JOIN evaluations ev ON ev.internship_id = i.id AND ev.type = 'COMPANY'
     WHERE i.company_id = ?
     ORDER BY u.full_name`, [await companyId(req.user.id)]));
}

// BR-16: thực tập thuộc doanh nghiệp khác -> 403
async function ownIntern(internshipId, cid) {
  const [it] = await query('SELECT id, status, company_id, mentor_user_id FROM internships WHERE id = ?', [internshipId]);
  if (!it) throw new AppError('Không tìm thấy thực tập', 404);
  if (it.company_id !== cid) throw new AppError('Không có quyền với thực tập này', 403);
  return it;
}

// Giao mentor kèm SV (làm căn cứ cho BR-13)
export async function assignMentor(req, res) {
  const cid = await companyId(req.user.id);
  const it = await ownIntern(req.params.id, cid);
  if (it.status !== 'ACTIVE') throw new AppError('Chỉ giao mentor khi SV đang thực tập', 409);
  const [m] = await query(
    "SELECT id FROM users WHERE id = ? AND role = 'MENTOR' AND company_id = ? AND is_active = 1",
    [req.body.mentorUserId ?? 0, cid]);
  if (!m) throw new AppError('Mentor không hợp lệ hoặc đã bị khóa');
  await query('UPDATE internships SET mentor_user_id = ? WHERE id = ?', [m.id, it.id]);
  if (it.mentor_user_id !== m.id) {
    const [st] = await query('SELECT s.user_id FROM internships i JOIN students s ON s.id = i.student_id WHERE i.id = ?', [it.id]);
    safeNotify(m.id, 'Bạn được giao kèm sinh viên mới', null, '/company/mentor');
    if (st) safeNotify(st.user_id, 'Bạn đã có mentor tại doanh nghiệp', null, '/student/internship');
  }
  res.json({ message: 'Đã giao mentor' });
}

export const evaluationCriteria = async (req, res) => res.json(EVALUATION_CRITERIA);

// FR-22: phiếu đánh giá của doanh nghiệp, nộp 1 lần (ma trận mục 4). scores = { [key tiêu chí]: 0–10 }
export async function submitEvaluation(req, res) {
  const criteria = EVALUATION_CRITERIA.map(({ key, label }) => {
    const score = parseScore(req.body.scores?.[key]);
    if (Number.isNaN(score)) throw new AppError(`Điểm "${label}" phải từ 0 đến 10`);
    return { key, label, score };
  });
  const total = Math.round(criteria.reduce((sum, c) => sum + c.score, 0) / criteria.length * 100) / 100;
  checkText(req.body.comment, 'Nhận xét');
  const comment = text(req.body.comment);
  if (!comment) throw new AppError('Nhập nhận xét');
  const cid = await companyId(req.user.id);
  await ownIntern(req.params.id, cid);
  await transaction(async (conn) => {
    // Khóa để không nộp phiếu cùng lúc nhà trường chốt kết quả (BR-15)
    const [[it]] = await conn.execute('SELECT id, status FROM internships WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!['ACTIVE', 'PENDING_EVAL'].includes(it.status)) {
      throw new AppError('Thực tập ở trạng thái này không nhận phiếu đánh giá', 409);
    }
    const [[done]] = await conn.execute("SELECT id FROM evaluations WHERE internship_id = ? AND type = 'COMPANY'", [it.id]);
    if (done) throw new AppError('Doanh nghiệp đã nộp phiếu cho sinh viên này', 409);
    await conn.execute(
      "INSERT INTO evaluations (internship_id, evaluator_id, type, score, criteria, comment) VALUES (?,?, 'COMPANY', ?, ?, ?)",
      [it.id, req.user.id, total, JSON.stringify(criteria), comment]);
  });
  res.status(201).json({ message: 'Đã nộp phiếu đánh giá', score: total });
}

// ---------------- Mentor: SV được giao kèm (FR-16, BR-16) ----------------
export async function mentorInterns(req, res) {
  res.json(await query(
    `SELECT i.id, i.status, COALESCE(i.start_date, p.start_date) start_date, COALESCE(i.end_date, p.end_date) end_date, u.full_name student_name, u.email,
            s.student_code, s.major, s.phone, COALESCE(i.position, jr.title) position,
            (SELECT COUNT(*) FROM weekly_reports w WHERE w.internship_id = i.id) report_count,
            (SELECT COUNT(*) FROM weekly_reports w WHERE w.internship_id = i.id AND w.mentor_confirmed = 0
               AND w.needs_revision = 0) pending_count
     FROM internships i
     JOIN students s ON s.id = i.student_id
     JOIN users u ON u.id = s.user_id
     LEFT JOIN internship_periods p ON p.id = i.period_id
     LEFT JOIN applications a ON a.id = i.application_id
     LEFT JOIN job_posts jp ON jp.id = a.post_id
     LEFT JOIN job_requests jr ON jr.id = jp.request_id
     WHERE i.mentor_user_id = ?
     ORDER BY u.full_name`, [req.user.id]));
}
