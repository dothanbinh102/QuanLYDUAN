// Module Nhà trường (Bình): FR-02, 03, 04, 06, 13, 14, 15, 24, 25 + quản lý tài khoản.
// Trạng thái theo docs/trang-thai.md; bước chuyển sai trả 409, thiếu lý do trả 400.
import bcrypt from 'bcryptjs';
import { query, transaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import {
  addBusinessDays, audit, autoClosePosts, autoEndInternships, businessDays, closeOpenApplications, getSettings,
  notifyPostClosed, safeNotify, toCsv,
} from './school.service.js';

const isBlank = (v) => v == null || String(v).trim() === '';
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isEmail = (v) => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const idOf = (v) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
const ratio = (a, b) => (Number(b) ? Number(a) / Number(b) : null); // mẫu số 0 -> null ("—")

function requireReason(reason, what = 'Thao tác này') {
  if (isBlank(reason)) throw new AppError(`${what} bắt buộc nhập lý do`);
  if (String(reason).length > 255) throw new AppError('Lý do tối đa 255 ký tự');
  return String(reason).trim();
}

// =====================================================================
// FR-25: Dashboard 9 chỉ số + việc cần xử lý
// =====================================================================
export async function dashboard(req, res) {
  await autoClosePosts();
  await autoEndInternships();
  const periodId = idOf(req.query.periodId);
  const major = isBlank(req.query.major) ? null : String(req.query.major);
  const companyId = idOf(req.query.companyId);   // FR-25: lọc theo doanh nghiệp tiếp nhận
  const lecturerId = idOf(req.query.lecturerId); // FR-25: lọc theo GVHD
  // Điều kiện lọc SV theo đợt/ngành/doanh nghiệp/GVHD, dùng lại cho mọi chỉ số
  const sf = `(? IS NULL OR s.period_id = ?) AND (? IS NULL OR s.major = ?)
    AND (? IS NULL OR EXISTS (SELECT 1 FROM internships fc WHERE fc.student_id = s.id AND fc.company_id = ?
         AND fc.status IN ('ACTIVE','PENDING_EVAL','FINALIZED')))
    AND (? IS NULL OR EXISTS (SELECT 1 FROM internships fl WHERE fl.student_id = s.id AND fl.lecturer_id = ?
         AND fl.status IN ('ACTIVE','PENDING_EVAL','FINALIZED')))`;
  const sp = [periodId, periodId, major, major, companyId, companyId, lecturerId, lecturerId];
  const one = async (sql, params = sp) => Object.values((await query(sql, params))[0])[0];
  const VALID = "('ACTIVE','PENDING_EVAL','FINALIZED')";

  const students = await one(`SELECT COUNT(*) FROM students s WHERE ${sf}`);
  const placed = await one(
    `SELECT COUNT(DISTINCT i.student_id) FROM internships i JOIN students s ON s.id = i.student_id
     WHERE i.status IN ${VALID} AND ${sf}`);
  const apps = await one(`SELECT COUNT(*) FROM applications a JOIN students s ON s.id = a.student_id WHERE ${sf}`);
  const offered = await one(
    `SELECT COUNT(*) FROM applications a JOIN students s ON s.id = a.student_id
     WHERE a.status IN ('OFFERED','ACCEPTED','DECLINED') AND ${sf}`); // đã từng Trúng tuyển
  const appStudents = await one(
    `SELECT COUNT(DISTINCT a.student_id) FROM applications a JOIN students s ON s.id = a.student_id WHERE ${sf}`);

  // G2: thời gian từ khi DN gửi yêu cầu đến khi bài được xuất bản (ngày làm việc)
  const published = await query(
    `SELECT jr.submitted_at, jp.published_at FROM job_posts jp JOIN job_requests jr ON jr.id = jp.request_id
     WHERE jp.published_at IS NOT NULL
       AND (? IS NULL OR COALESCE(jp.period_id, jr.period_id) = ?)
       AND (? IS NULL OR jp.major = ?)
       AND (? IS NULL OR jr.company_id = ?)`,
    [periodId, periodId, major, major, companyId, companyId]);
  const avgProcessing = published.length
    ? published.reduce((t, r) => t + businessDays(r.submitted_at, r.published_at), 0) / published.length : null;

  // G3: có GVHD trước ngày bắt đầu (lần phân công đầu tiên không muộn hơn ngày bắt đầu)
  const lecturerOnTime = await one(
    `SELECT COUNT(*) FROM internships i JOIN students s ON s.id = i.student_id
     LEFT JOIN internship_periods p ON p.id = i.period_id
     WHERE i.status IN ${VALID} AND i.lecturer_id IS NOT NULL AND ${sf}
       AND COALESCE((SELECT MIN(l.created_at) FROM audit_logs l
                     WHERE l.entity = 'internship' AND l.entity_id = i.id AND l.action = 'ASSIGN_LECTURER'), '1970-01-01')
           <= COALESCE(i.start_date, p.start_date)`);
  const reports = await one(
    `SELECT COUNT(*) FROM weekly_reports w JOIN internships i ON i.id = w.internship_id
     JOIN students s ON s.id = i.student_id WHERE ${sf}`);
  const reportsOnTime = await one(
    `SELECT COUNT(*) FROM weekly_reports w JOIN internships i ON i.id = w.internship_id
     JOIN students s ON s.id = i.student_id WHERE w.is_late = 0 AND ${sf}`);
  const started = await one(
    `SELECT COUNT(*) FROM internships i JOIN students s ON s.id = i.student_id
     WHERE i.status IN ('ACTIVE','PENDING_EVAL','FINALIZED','DROPPED') AND ${sf}`);
  const passed = await one(
    `SELECT COUNT(*) FROM internships i JOIN students s ON s.id = i.student_id
     WHERE i.status = 'FINALIZED' AND i.final_result = 'PASS' AND ${sf}`);
  const avgScore = await one(
    `SELECT AVG(i.final_score) FROM internships i JOIN students s ON s.id = i.student_id
     WHERE i.status = 'FINALIZED' AND ${sf}`);
  // Tỷ lệ nhận việc (Should): "Đã nhận việc" = ACCEPTED trên bài loại FULLTIME (BR-17, migration 001)
  const jobSeekers = await one(
    `SELECT COUNT(DISTINCT a.student_id) FROM applications a JOIN students s ON s.id = a.student_id
     JOIN job_posts jp ON jp.id = a.post_id JOIN job_requests jr ON jr.id = jp.request_id
     WHERE jr.job_type = 'FULLTIME' AND s.is_final_year = 1 AND ${sf}`);
  const hired = await one(
    `SELECT COUNT(DISTINCT a.student_id) FROM applications a JOIN students s ON s.id = a.student_id
     JOIN job_posts jp ON jp.id = a.post_id JOIN job_requests jr ON jr.id = jp.request_id
     WHERE jr.job_type = 'FULLTIME' AND s.is_final_year = 1 AND a.status = 'ACCEPTED' AND ${sf}`);

  const placedForLecturer = await one(
    `SELECT COUNT(*) FROM internships i JOIN students s ON s.id = i.student_id WHERE i.status IN ${VALID} AND ${sf}`);

  // Việc cần xử lý
  const settings = await getSettings();
  const waiting = await query("SELECT submitted_at FROM job_requests WHERE status IN ('SUBMITTED','REVIEWING')");
  const now = new Date().toISOString();
  const todo = {
    companiesPending: await one("SELECT COUNT(*) FROM companies WHERE verify_status = 'PENDING'", []),
    requestsWaiting: waiting.length,
    requestsOverdue: waiting.filter((r) => businessDays(r.submitted_at, now) > settings.response_days).length,
    postsDraft: await one("SELECT COUNT(*) FROM job_posts WHERE status = 'DRAFT'", []),
    externalPending: await one("SELECT COUNT(*) FROM internships WHERE status = 'PENDING_CONFIRM'", []),
    withoutLecturer: await one(
      `SELECT COUNT(*) FROM internships i JOIN students s ON s.id = i.student_id
       WHERE i.status = 'ACTIVE' AND i.lecturer_id IS NULL AND ${sf}`),
    pendingEval: await one(
      `SELECT COUNT(*) FROM internships i JOIN students s ON s.id = i.student_id
       WHERE i.status = 'PENDING_EVAL' AND ${sf}`),
    // BR-09: SV chưa có nơi thực tập khi đã quá hạn của đợt
    unplacedOverdue: await one(
      `SELECT COUNT(*) FROM students s JOIN internship_periods p ON p.id = s.period_id
       WHERE COALESCE(s.placement_extended_until, p.placement_deadline) < CURDATE() AND s.is_eligible = 1 AND ${sf}
         AND NOT EXISTS (SELECT 1 FROM internships i WHERE i.student_id = s.id AND i.status IN ${VALID})`),
  };

  const majors = (await query(
    "SELECT DISTINCT major FROM students WHERE major IS NOT NULL AND major <> '' ORDER BY major")).map((r) => r.major);

  res.json({
    students,
    majors,
    metrics: {
      placementRate: ratio(placed, students),
      offerRate: ratio(offered, apps),
      avgApplications: ratio(apps, appStudents),
      avgProcessingDays: avgProcessing,
      lecturerOnTimeRate: ratio(lecturerOnTime, placedForLecturer),
      reportOnTimeRate: ratio(reportsOnTime, reports),
      completionRate: ratio(passed, started),
      avgScore: avgScore == null ? null : Number(avgScore),
      hiredRate: ratio(hired, jobSeekers),
    },
    raw: { placed, apps, offered, appStudents, reports, reportsOnTime, started, passed, jobSeekers, hired },
    todo,
  });
}

// FR-25 (Should): xuất Excel (CSV mở bằng Excel)
const EXPORTS = {
  students: {
    file: 'sinh-vien',
    columns: [['student_code', 'MSSV'], ['full_name', 'Họ tên'], ['email', 'Email'], ['class_name', 'Lớp'],
      ['major', 'Ngành'], ['period_name', 'Đợt'], ['company_name', 'Nơi thực tập'], ['lecturer_name', 'GVHD'],
      ['internship_status', 'Trạng thái thực tập']],
    sql: `SELECT s.student_code, u.full_name, u.email, s.class_name, s.major, p.name period_name,
                 COALESCE(c.name, i.external_company_name) company_name, lu.full_name lecturer_name,
                 i.status internship_status
          FROM students s JOIN users u ON u.id = s.user_id
          LEFT JOIN internship_periods p ON p.id = s.period_id
          LEFT JOIN internships i ON i.student_id = s.id AND i.active_key IS NOT NULL
          LEFT JOIN companies c ON c.id = i.company_id
          LEFT JOIN lecturers l ON l.id = i.lecturer_id LEFT JOIN users lu ON lu.id = l.user_id
          WHERE (? IS NULL OR s.period_id = ?) ORDER BY s.student_code`,
  },
  results: {
    file: 'ket-qua-thuc-tap',
    columns: [['student_code', 'MSSV'], ['full_name', 'Họ tên'], ['company_name', 'Doanh nghiệp'],
      ['company_score', 'Điểm DN'], ['lecturer_score', 'Điểm GVHD'], ['final_score', 'Điểm tổng'],
      ['final_result', 'Kết quả'], ['status', 'Trạng thái']],
    sql: `SELECT s.student_code, u.full_name, COALESCE(c.name, i.external_company_name) company_name,
                 (SELECT score FROM evaluations e WHERE e.internship_id = i.id AND e.type = 'COMPANY') company_score,
                 (SELECT score FROM evaluations e WHERE e.internship_id = i.id AND e.type = 'LECTURER') lecturer_score,
                 i.final_score, i.final_result, i.status
          FROM internships i JOIN students s ON s.id = i.student_id JOIN users u ON u.id = s.user_id
          LEFT JOIN companies c ON c.id = i.company_id
          WHERE i.active_key IS NOT NULL AND (? IS NULL OR i.period_id = ?) ORDER BY s.student_code`,
  },
};

export async function exportCsv(req, res) {
  const ex = EXPORTS[req.params.kind];
  if (!ex) throw new AppError('Loại báo cáo không hợp lệ', 404);
  const periodId = idOf(req.query.periodId);
  const rows = await query(ex.sql, [periodId, periodId]);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${ex.file}.csv"`);
  res.send(toCsv(ex.columns, rows));
}

// =====================================================================
// Tham số cấu hình
// =====================================================================
export const listSettings = async (req, res) => res.json(await query('SELECT * FROM settings ORDER BY `key`'));

export async function updateSettings(req, res) {
  const values = req.body || {};
  const known = new Set((await query('SELECT `key` FROM settings')).map((r) => r.key));
  const entries = Object.entries(values);
  for (const [k, v] of entries) {
    if (!known.has(k)) throw new AppError(`Tham số không tồn tại: ${k}`);
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) throw new AppError(`Giá trị không hợp lệ: ${k}`);
  }
  const merged = { ...(await getSettings()), ...Object.fromEntries(entries.map(([k, v]) => [k, Number(v)])) };
  if (merged.weight_company + merged.weight_lecturer !== 100) throw new AppError('Tổng hai trọng số điểm phải bằng 100');
  await transaction(async (c) => {
    for (const [k, v] of entries) {
      await c.execute('UPDATE settings SET value = ? WHERE `key` = ?', [String(Number(v)), k]);
      await audit(c, req.user.id, 'UPDATE_SETTING', 'setting', null, null, String(v), k);
    }
  });
  res.json({ message: 'Đã lưu tham số' });
}

// =====================================================================
// FR-02: Đợt thực tập
// =====================================================================
export const listPeriods = async (req, res) => res.json(await query(
  `SELECT p.*, (SELECT COUNT(*) FROM students s WHERE s.period_id = p.id) student_count
   FROM internship_periods p ORDER BY p.start_date DESC`));

function readPeriod(body) {
  const { name, startDate, endDate, placementDeadline, wishDeadline } = body;
  const reportWeekday = body.reportWeekday == null || body.reportWeekday === '' ? 7 : Number(body.reportWeekday);
  if (isBlank(name)) throw new AppError('Nhập tên đợt');
  if (!isDate(startDate) || !isDate(endDate)) throw new AppError('Ngày bắt đầu/kết thúc không hợp lệ (YYYY-MM-DD)');
  if (endDate <= startDate) throw new AppError('Ngày kết thúc phải sau ngày bắt đầu');
  for (const [v, label] of [[placementDeadline, 'Hạn có nơi thực tập'], [wishDeadline, 'Hạn đăng ký GVHD']]) {
    if (!isBlank(v) && !isDate(v)) throw new AppError(`${label} không hợp lệ`);
  }
  if (!isBlank(placementDeadline) && placementDeadline > startDate) {
    throw new AppError('Hạn có nơi thực tập phải trước hoặc bằng ngày bắt đầu');
  }
  if (!Number.isInteger(reportWeekday) || reportWeekday < 1 || reportWeekday > 7) {
    throw new AppError('Ngày nộp báo cáo tuần từ 1 (Thứ 2) đến 7 (Chủ nhật)');
  }
  return [String(name).trim(), startDate, endDate, placementDeadline || null, wishDeadline || null, reportWeekday];
}

export async function createPeriod(req, res) {
  const v = readPeriod(req.body);
  const r = await query(
    `INSERT INTO internship_periods (name, start_date, end_date, placement_deadline, wish_deadline, report_weekday)
     VALUES (?,?,?,?,?,?)`, v);
  await audit(null, req.user.id, 'CREATE_PERIOD', 'period', r.insertId, null, 'DRAFT');
  res.status(201).json({ id: r.insertId, message: 'Đã tạo đợt' });
}

export async function updatePeriod(req, res) {
  const v = readPeriod(req.body);
  const [p] = await query('SELECT status FROM internship_periods WHERE id = ?', [req.params.id]);
  if (!p) throw new AppError('Không tìm thấy đợt', 404);
  if (p.status === 'CLOSED') throw new AppError('Đợt đã đóng, không sửa được', 409);
  await query(
    `UPDATE internship_periods SET name = ?, start_date = ?, end_date = ?, placement_deadline = ?,
       wish_deadline = ?, report_weekday = ? WHERE id = ?`, [...v, req.params.id]);
  res.json({ message: 'Đã lưu đợt' });
}

const PERIOD_FLOW = { DRAFT: ['OPEN'], OPEN: ['RUNNING', 'DRAFT'], RUNNING: ['CLOSED'], CLOSED: [] };
export async function setPeriodStatus(req, res) {
  const { status } = req.body;
  const [p] = await query('SELECT status FROM internship_periods WHERE id = ?', [req.params.id]);
  if (!p) throw new AppError('Không tìm thấy đợt', 404);
  if (!PERIOD_FLOW[p.status]?.includes(status)) {
    throw new AppError(`Không thể chuyển đợt từ ${p.status} sang ${status}`, 409);
  }
  await query('UPDATE internship_periods SET status = ? WHERE id = ?', [status, req.params.id]);
  await audit(null, req.user.id, 'SET_PERIOD_STATUS', 'period', Number(req.params.id), p.status, status);
  res.json({ message: 'Đã cập nhật trạng thái đợt' });
}

// =====================================================================
// FR-03: Sinh viên + nhập từ Excel
// =====================================================================
export async function listStudents(req, res) {
  const periodId = idOf(req.query.periodId);
  const kw = `%${req.query.q || ''}%`;
  res.json(await query(
    `SELECT s.id, s.student_code, s.class_name, s.major, s.period_id, s.is_eligible, s.is_final_year,
            u.full_name, u.email, u.is_active, p.name period_name,
            (SELECT i.status FROM internships i WHERE i.student_id = s.id AND i.active_key IS NOT NULL
             ORDER BY i.id DESC LIMIT 1) internship_status
     FROM students s JOIN users u ON u.id = s.user_id
     LEFT JOIN internship_periods p ON p.id = s.period_id
     WHERE (? IS NULL OR s.period_id = ?) AND (s.student_code LIKE ? OR u.full_name LIKE ? OR u.email LIKE ?)
     ORDER BY s.student_code`, [periodId, periodId, kw, kw, kw]));
}

const FLAG = (v) => {
  const s = String(v ?? '').trim().toLowerCase();
  if (['1', 'x', 'có', 'co', 'yes', 'true', 'y'].includes(s)) return 1;
  if (['', '0', 'không', 'khong', 'no', 'false', 'n'].includes(s)) return 0;
  return null;
};

// Nhận các dòng đã đọc từ file Excel/CSV ở giao diện. Báo lỗi từng dòng; có lỗi thì không nhập dòng nào.
// BR-20: tạo tài khoản SV, mật khẩu ban đầu = MSSV (SV đổi sau khi đăng nhập).
export async function importStudents(req, res) {
  const { periodId, rows } = req.body || {};
  const pid = idOf(periodId);
  if (!pid) throw new AppError('Chọn đợt thực tập');
  const [period] = await query('SELECT id, status FROM internship_periods WHERE id = ?', [pid]);
  if (!period) throw new AppError('Không tìm thấy đợt', 404);
  if (period.status === 'CLOSED') throw new AppError('Đợt đã đóng', 409);
  if (!Array.isArray(rows) || !rows.length) throw new AppError('File không có dòng dữ liệu nào');
  if (rows.length > 2000) throw new AppError('Tối đa 2000 dòng mỗi lần nhập');

  const errors = [];
  const clean = [];
  const seenCode = new Set();
  const seenEmail = new Set();
  rows.forEach((r, i) => {
    const line = Number(r.line) || i + 2; // dòng 1 là tiêu đề
    const e = [];
    const code = String(r.student_code ?? '').trim();
    const name = String(r.full_name ?? '').trim();
    const email = String(r.email ?? '').trim().toLowerCase();
    if (!/^[A-Za-z0-9]{5,20}$/.test(code)) e.push('MSSV trống hoặc sai định dạng');
    if (!name) e.push('thiếu họ tên');
    if (!isEmail(email)) e.push('email không hợp lệ');
    const eligible = FLAG(r.is_eligible ?? '1');
    const finalYear = FLAG(r.is_final_year);
    if (eligible === null) e.push('cờ Đủ điều kiện phải là Có/Không');
    if (finalYear === null) e.push('cờ Năm cuối phải là Có/Không');
    if (seenCode.has(code)) e.push('MSSV trùng trong file');
    if (seenEmail.has(email)) e.push('email trùng trong file');
    seenCode.add(code);
    seenEmail.add(email);
    if (e.length) errors.push({ line, errors: e });
    else {
      clean.push({ line, code, name, email, eligible, finalYear,
        className: String(r.class_name ?? '').trim() || null, major: String(r.major ?? '').trim() || null });
    }
  });

  if (clean.length) {
    const codes = clean.map((r) => r.code);
    const emails = clean.map((r) => r.email);
    const marks = (a) => a.map(() => '?').join(',');
    const takenCodes = new Set((await query(
      `SELECT student_code FROM students WHERE student_code IN (${marks(codes)})`, codes)).map((r) => r.student_code));
    const takenEmails = new Set((await query(
      `SELECT email FROM users WHERE email IN (${marks(emails)})`, emails)).map((r) => r.email.toLowerCase()));
    for (const r of clean) {
      const e = [];
      if (takenCodes.has(r.code)) e.push('MSSV đã tồn tại trong hệ thống');
      if (takenEmails.has(r.email)) e.push('email đã có tài khoản');
      if (e.length) errors.push({ line: r.line, errors: e });
    }
  }
  if (errors.length) {
    errors.sort((a, b) => a.line - b.line);
    return res.status(400).json({ message: `Có ${errors.length} dòng lỗi, chưa nhập dòng nào`, errors });
  }

  await transaction(async (c) => {
    for (const r of clean) {
      const hash = await bcrypt.hash(r.code, 10);
      const [u] = await c.execute(
        "INSERT INTO users (email, password_hash, full_name, role) VALUES (?,?,?, 'STUDENT')", [r.email, hash, r.name]);
      await c.execute(
        `INSERT INTO students (user_id, student_code, class_name, major, period_id, is_eligible, is_final_year)
         VALUES (?,?,?,?,?,?,?)`, [u.insertId, r.code, r.className, r.major, pid, r.eligible, r.finalYear]);
    }
    await audit(c, req.user.id, 'IMPORT_STUDENTS', 'period', pid, null, null, `${clean.length} sinh viên`);
  });
  res.status(201).json({ message: `Đã nhập ${clean.length} sinh viên`, imported: clean.length });
}

// =====================================================================
// FR-04: Xác minh doanh nghiệp (BR-01, BR-18, BR-20)
// =====================================================================
export async function listCompanies(req, res) {
  const { status } = req.query;
  res.json(await query(
    `SELECT c.*, u.email hr_email, u.full_name hr_name, u.is_active hr_active,
            (SELECT COUNT(*) FROM job_posts jp JOIN job_requests jr ON jr.id = jp.request_id
             WHERE jr.company_id = c.id AND jp.status = 'PUBLISHED') open_posts
     FROM companies c JOIN users u ON u.id = c.owner_user_id
     WHERE (? IS NULL OR c.verify_status = ?) ORDER BY c.created_at DESC`, [status || null, status || null]));
}

// action -> [từ các trạng thái, sang, bắt buộc lý do]
const COMPANY_FLOW = {
  VERIFY: [['PENDING'], 'VERIFIED', false],
  NEED_INFO: [['PENDING'], 'NEED_INFO', true],
  REJECT: [['PENDING'], 'REJECTED', true],
  SUSPEND: [['VERIFIED'], 'SUSPENDED', true],
  UNSUSPEND: [['SUSPENDED'], 'VERIFIED', false],
};

export async function verifyCompany(req, res) {
  const { action } = req.body;
  const rule = COMPANY_FLOW[action];
  if (!rule) throw new AppError('Thao tác không hợp lệ');
  const [from, to, needReason] = rule;
  const reason = needReason ? requireReason(req.body.reason) : (req.body.reason || null);

  const company = await transaction(async (c) => {
    const [[co]] = await c.execute('SELECT * FROM companies WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!co) throw new AppError('Không tìm thấy doanh nghiệp', 404);
    if (!from.includes(co.verify_status)) {
      throw new AppError(`Không thể chuyển doanh nghiệp từ ${co.verify_status} sang ${to}`, 409);
    }
    await c.execute('UPDATE companies SET verify_status = ?, verify_note = ? WHERE id = ?', [to, reason, co.id]);
    if (action === 'VERIFY' || action === 'NEED_INFO') {
      // BR-20: kích hoạt tài khoản HR khi doanh nghiệp được xác minh, hoặc khi cần bổ sung để HR
      // đăng nhập sửa hồ sơ (vẫn chưa gửi được yêu cầu tuyển dụng – BR-01)
      await c.execute('UPDATE users SET is_active = 1 WHERE id = ?', [co.owner_user_id]);
    }
    if (action === 'SUSPEND') {
      // BR-18: bài đang mở -> Tạm dừng; đơn và thực tập giữ nguyên
      await c.execute(
        `UPDATE job_posts jp JOIN job_requests jr ON jr.id = jp.request_id
         SET jp.status = 'PAUSED' WHERE jr.company_id = ? AND jp.status = 'PUBLISHED'`, [co.id]);
    }
    await audit(c, req.user.id, `COMPANY_${action}`, 'company', co.id, co.verify_status, to, reason);
    return co;
  });

  const msg = {
    VERIFY: 'Doanh nghiệp đã được nhà trường xác minh',
    NEED_INFO: 'Nhà trường yêu cầu bổ sung hồ sơ doanh nghiệp',
    REJECT: 'Hồ sơ doanh nghiệp bị từ chối',
    SUSPEND: 'Doanh nghiệp bị tạm khóa',
    UNSUSPEND: 'Doanh nghiệp đã được mở khóa',
  }[action];
  safeNotify(company.owner_user_id, msg, reason, '/company/profile');
  res.json({ message: 'Đã cập nhật' });
}

// =====================================================================
// FR-06: Yêu cầu tuyển dụng -> Bài đăng (BR-02, BR-04, BR-05, BR-06)
// =====================================================================
export async function listJobRequests(req, res) {
  const settings = await getSettings();
  const rows = await query(
    `SELECT jr.*, c.name company_name, c.verify_status company_status, p.name period_name,
            jp.id post_id, jp.status post_status
     FROM job_requests jr JOIN companies c ON c.id = jr.company_id
     LEFT JOIN internship_periods p ON p.id = jr.period_id
     LEFT JOIN job_posts jp ON jp.request_id = jr.id
     WHERE jr.status <> 'DRAFT' AND (? IS NULL OR jr.status = ?)
     ORDER BY FIELD(jr.status,'SUBMITTED','REVIEWING','NEED_INFO','APPROVED','REJECTED'), jr.submitted_at`,
    [req.query.status || null, req.query.status || null]);
  const now = new Date().toISOString();
  // BR-04: đánh dấu yêu cầu đã quá hạn phản hồi
  res.json(rows.map((r) => ({
    ...r,
    waiting_days: businessDays(r.submitted_at, now),
    overdue: ['SUBMITTED', 'REVIEWING'].includes(r.status) && businessDays(r.submitted_at, now) > settings.response_days,
  })));
}

const REQUEST_FLOW = {
  START: [['SUBMITTED'], 'REVIEWING', false],
  APPROVE: [['REVIEWING'], 'APPROVED', false],
  NEED_INFO: [['REVIEWING'], 'NEED_INFO', true],
  REJECT: [['REVIEWING'], 'REJECTED', true],
};

export async function reviewJobRequest(req, res) {
  const rule = REQUEST_FLOW[req.body.action];
  if (!rule) throw new AppError('Thao tác không hợp lệ');
  const [from, to, needReason] = rule;
  const note = needReason ? requireReason(req.body.note, 'Từ chối / yêu cầu bổ sung') : null;

  const result = await transaction(async (c) => {
    const [[jr]] = await c.execute(
      `SELECT jr.*, c.owner_user_id, c.verify_status FROM job_requests jr
       JOIN companies c ON c.id = jr.company_id WHERE jr.id = ? FOR UPDATE`, [req.params.id]);
    if (!jr) throw new AppError('Không tìm thấy yêu cầu', 404);
    if (!from.includes(jr.status)) throw new AppError(`Không thể chuyển yêu cầu từ ${jr.status} sang ${to}`, 409);
    if (to === 'APPROVED' && jr.verify_status !== 'VERIFIED') {
      throw new AppError('Doanh nghiệp chưa xác minh hoặc đang bị tạm khóa (BR-01)', 409);
    }
    await c.execute('UPDATE job_requests SET status = ?, review_note = ? WHERE id = ?',
      [to, note ?? jr.review_note, jr.id]);
    let postId = null;
    if (to === 'APPROVED') {
      // Đã duyệt -> tạo 1 Bài đăng ở trạng thái Bản nháp, giữ nguyên yêu cầu gốc
      const draftContent = [jr.description, jr.requirements].filter(Boolean).join('\n\n') || null;
      const [p] = await c.execute(
        'INSERT INTO job_posts (request_id, title, content, period_id, status) VALUES (?,?,?,?, \'DRAFT\')',
        [jr.id, jr.title, draftContent, jr.period_id]);
      postId = p.insertId;
    }
    await audit(c, req.user.id, `REQUEST_${req.body.action}`, 'job_request', jr.id, jr.status, to, note);
    return { jr, postId };
  });

  if (to !== 'REVIEWING') {
    const msg = { APPROVED: 'Yêu cầu tuyển dụng đã được duyệt', NEED_INFO: 'Yêu cầu tuyển dụng cần bổ sung',
      REJECTED: 'Yêu cầu tuyển dụng bị từ chối' }[to];
    safeNotify(result.jr.owner_user_id, msg, note || result.jr.title, '/company');
  }
  res.json({ message: 'Đã cập nhật', postId: result.postId });
}

export async function listPosts(req, res) {
  await autoClosePosts();
  res.json(await query(
    `SELECT jp.*, COALESCE(jp.title, jr.title) display_title, jr.title request_title, jr.requirements,
            jr.benefits, jr.location, jr.deadline, jr.quantity, jr.job_type, c.name company_name,
            p.name period_name,
            (SELECT COUNT(*) FROM applications a WHERE a.post_id = jp.id) application_count,
            (SELECT COUNT(*) FROM applications a WHERE a.post_id = jp.id AND a.status = 'ACCEPTED') accepted_count
     FROM job_posts jp JOIN job_requests jr ON jr.id = jp.request_id
     JOIN companies c ON c.id = jr.company_id LEFT JOIN internship_periods p ON p.id = jp.period_id
     WHERE (? IS NULL OR jp.status = ?)
     ORDER BY FIELD(jp.status,'DRAFT','PUBLISHED','PAUSED','CLOSED'), jp.id DESC`,
  [req.query.status || null, req.query.status || null]));
}

// Biên tập bài: tiêu đề, nội dung, ngành, đợt (BR-02: chỉ nhà trường sửa)
export async function updatePost(req, res) {
  const { title, content, major, periodId } = req.body;
  if (isBlank(title)) throw new AppError('Nhập tiêu đề bài đăng');
  if (String(title).length > 200) throw new AppError('Tiêu đề tối đa 200 ký tự');
  const [post] = await query(
    `SELECT jp.status, jr.job_type FROM job_posts jp JOIN job_requests jr ON jr.id = jp.request_id WHERE jp.id = ?`,
    [req.params.id]);
  if (!post) throw new AppError('Không tìm thấy bài đăng', 404);
  if (post.status === 'CLOSED') throw new AppError('Bài đã đóng, không sửa được', 409);
  const cleanMajor = isBlank(major) ? null : String(major).trim();
  const cleanPeriod = idOf(periodId);
  if (post.status === 'PUBLISHED' && post.job_type === 'INTERNSHIP' && (!cleanMajor || !cleanPeriod)) {
    throw new AppError('Bài thực tập đang xuất bản phải gắn ngành và đợt (BR-06)');
  }
  await query('UPDATE job_posts SET title = ?, content = ?, major = ?, period_id = ? WHERE id = ?',
    [String(title).trim(), content || null, cleanMajor, cleanPeriod, req.params.id]);
  await audit(null, req.user.id, 'EDIT_POST', 'job_post', Number(req.params.id));
  res.json({ message: 'Đã lưu bài đăng' });
}

const POST_FLOW = {
  PUBLISH: [['DRAFT'], 'PUBLISHED'],
  PAUSE: [['PUBLISHED'], 'PAUSED'],
  RESUME: [['PAUSED'], 'PUBLISHED'],
  CLOSE: [['PUBLISHED', 'PAUSED'], 'CLOSED'],
};

export async function setPostStatus(req, res) {
  const rule = POST_FLOW[req.body.action];
  if (!rule) throw new AppError('Thao tác không hợp lệ');
  const [from, to] = rule;
  let affected = [];
  await transaction(async (c) => {
    const [[post]] = await c.execute(
      `SELECT jp.*, jr.job_type, jr.deadline, c.verify_status FROM job_posts jp
       JOIN job_requests jr ON jr.id = jp.request_id JOIN companies c ON c.id = jr.company_id
       WHERE jp.id = ? FOR UPDATE`, [req.params.id]);
    if (!post) throw new AppError('Không tìm thấy bài đăng', 404);
    if (!from.includes(post.status)) throw new AppError(`Không thể chuyển bài từ ${post.status} sang ${to}`, 409);
    if (to === 'PUBLISHED') {
      if (post.verify_status !== 'VERIFIED') throw new AppError('Doanh nghiệp đang bị tạm khóa hoặc chưa xác minh', 409);
      if (post.deadline && post.deadline < new Date().toLocaleDateString('sv-SE')) {
        throw new AppError('Bài đã quá hạn nộp, không xuất bản được', 409);
      }
      // BR-06: bài thực tập phải gắn ngành và đợt để chỉ hiện cho đúng SV
      if (post.job_type === 'INTERNSHIP' && (!post.major || !post.period_id)) {
        throw new AppError('Bài thực tập phải gắn ngành và đợt trước khi xuất bản (BR-06)');
      }
    }
    await c.execute(
      `UPDATE job_posts SET status = ?,
         published_at = IF(? = 'PUBLISHED' AND published_at IS NULL, NOW(), published_at),
         closed_at = IF(? = 'CLOSED', NOW(), closed_at) WHERE id = ?`, [to, to, to, post.id]);
    await audit(c, req.user.id, `POST_${req.body.action}`, 'job_post', post.id, post.status, to, req.body.reason || null);
    if (to === 'CLOSED') affected = await closeOpenApplications(c, post.id); // đơn chưa kết thúc của bài cũng đóng
  });
  notifyPostClosed(affected);
  res.json({ message: 'Đã cập nhật bài đăng' });
}

// =====================================================================
// FR-13, FR-14, FR-15: Thực tập, xác nhận ngoài hệ thống, GVHD
// =====================================================================
export async function listInternships(req, res) {
  await autoEndInternships();
  const periodId = idOf(req.query.periodId);
  const { response_days: limit = 3 } = await getSettings(); // BR-19: xác nhận trong 3 ngày làm việc
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const rows = await query(
    `SELECT i.*, u.full_name student_name, s.student_code, s.major, p.name period_name,
            COALESCE(c.name, i.external_company_name) company_name, lu.full_name lecturer_name
     FROM internships i
     JOIN students s ON s.id = i.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN internship_periods p ON p.id = i.period_id
     LEFT JOIN companies c ON c.id = i.company_id
     LEFT JOIN lecturers l ON l.id = i.lecturer_id LEFT JOIN users lu ON lu.id = l.user_id
     WHERE (? IS NULL OR i.period_id = ?) AND (? IS NULL OR i.status = ?)
     ORDER BY FIELD(i.status,'PENDING_CONFIRM','ACTIVE','PENDING_EVAL','FINALIZED','DROPPED','REJECTED'), i.created_at DESC`,
    [periodId, periodId, req.query.status || null, req.query.status || null]);
  res.json(rows.map((r) => (r.status === 'PENDING_CONFIRM'
    ? { ...r, waiting_days: businessDays(r.created_at, now), overdue: businessDays(r.created_at, now) > limit }
    : r)));
}

// FR-13 / BR-19: xác nhận hoặc từ chối khai báo ngoài hệ thống
export async function confirmInternship(req, res) {
  const { action } = req.body;
  if (!['CONFIRM', 'REJECT'].includes(action)) throw new AppError('Thao tác không hợp lệ');
  const reason = action === 'REJECT' ? requireReason(req.body.reason, 'Từ chối') : null;
  const to = action === 'CONFIRM' ? 'ACTIVE' : 'REJECTED';
  const st = await getSettings();
  const thresholdDays = st.external_extend_threshold ?? 5; // BR-19 (tham số)
  const extendDays = st.external_extend_days ?? 5;          // BR-19 (tham số)
  let extendedTo = null;
  const it = await transaction(async (c) => {
    const [[row]] = await c.execute(
      `SELECT i.*, s.user_id student_user_id FROM internships i JOIN students s ON s.id = i.student_id
       WHERE i.id = ? FOR UPDATE`, [req.params.id]);
    if (!row) throw new AppError('Không tìm thấy thực tập', 404);
    if (row.status !== 'PENDING_CONFIRM') throw new AppError(`Không thể xác nhận thực tập ở trạng thái ${row.status}`, 409);
    await c.execute('UPDATE internships SET status = ?, status_note = ? WHERE id = ?', [to, reason, row.id]);
    if (to === 'ACTIVE') {
      // BR-08: SV đã có nơi -> mọi đơn thực tập còn mở (gồm cả OFFERED) trong đợt chuyển Đã đóng (CLOSED).
      await c.execute(
        `UPDATE applications a JOIN job_posts jp ON jp.id = a.post_id JOIN job_requests jr ON jr.id = jp.request_id
         SET a.status = 'CLOSED'
         WHERE a.student_id = ? AND jr.job_type = 'INTERNSHIP'
           AND (? IS NULL OR COALESCE(jp.period_id, jr.period_id) = ?)
           AND a.status IN ('SUBMITTED','REVIEWING','INTERVIEW','OFFERED')`,
        [row.student_id, row.period_id, row.period_id]);
    }
    if (to === 'REJECTED') {
      // BR-19: bị từ chối khi còn dưới N ngày đến hạn -> hạn của SV này lùi thêm M ngày làm việc
      const [[stu]] = await c.execute(
        `SELECT s.placement_extended_until ext, p.placement_deadline dl FROM students s
         LEFT JOIN internship_periods p ON p.id = s.period_id WHERE s.id = ? FOR UPDATE`, [row.student_id]);
      const current = stu?.ext || stu?.dl;
      const today = new Date().toLocaleDateString('sv-SE');
      if (current && (Date.parse(current) - Date.parse(today)) / 86400000 < thresholdDays) {
        extendedTo = addBusinessDays(current > today ? current : today, extendDays);
        await c.execute('UPDATE students SET placement_extended_until = ? WHERE id = ?', [extendedTo, row.student_id]);
      }
    }
    await audit(c, req.user.id, `EXTERNAL_${action}`, 'internship', row.id, row.status, to,
      extendedTo ? `${reason} | BR-19: lùi hạn đến ${extendedTo}` : reason);
    return row;
  });
  const note = extendedTo ? `${reason}. Hạn có nơi thực tập của bạn được lùi đến ${extendedTo}.` : reason;
  safeNotify(it.student_user_id,
    action === 'CONFIRM' ? 'Nơi thực tập tự tìm đã được xác nhận' : 'Khai báo nơi thực tập bị từ chối',
    note, '/student/internship');
  res.json({ message: extendedTo ? `Đã từ chối; hạn của sinh viên được lùi đến ${extendedTo}` : 'Đã cập nhật', extendedTo });
}

// Số SV đang được 1 GVHD hướng dẫn trong 1 đợt (BR-10)
const LOAD_SQL = `SELECT COUNT(*) n FROM internships
                  WHERE lecturer_id = ? AND period_id <=> ? AND status IN ('ACTIVE','PENDING_EVAL','FINALIZED')`;

export async function listLecturers(req, res) {
  const periodId = idOf(req.query.periodId);
  res.json(await query(
    `SELECT l.id, l.lecturer_code, l.department, l.max_students, u.full_name, u.email, u.is_active,
            (SELECT COUNT(*) FROM internships i WHERE i.lecturer_id = l.id
               AND i.status IN ('ACTIVE','PENDING_EVAL','FINALIZED') AND (? IS NULL OR i.period_id = ?)) assigned
     FROM lecturers l JOIN users u ON u.id = l.user_id ORDER BY l.lecturer_code`, [periodId, periodId]));
}

// US-05: Khoa nâng hạn mức trước khi gán vượt
export async function setLecturerQuota(req, res) {
  const max = Number(req.body.maxStudents);
  if (!Number.isInteger(max) || max < 0 || max > 100) throw new AppError('Hạn mức là số nguyên từ 0 đến 100');
  // BR-10: không hạ hạn mức xuống thấp hơn số SV đang hướng dẫn trong bất kỳ đợt nào
  const [{ peak } = { peak: 0 }] = await query(
    `SELECT COALESCE(MAX(n), 0) peak FROM (
       SELECT COUNT(*) n FROM internships WHERE lecturer_id = ? AND status IN ('ACTIVE','PENDING_EVAL','FINALIZED')
       GROUP BY period_id) t`, [req.params.id]);
  if (max < Number(peak)) throw new AppError(`Giảng viên đang hướng dẫn ${peak} SV, không thể hạ hạn mức xuống ${max}`, 409);
  const r = await query('UPDATE lecturers SET max_students = ? WHERE id = ?', [max, req.params.id]);
  if (!r.affectedRows) throw new AppError('Không tìm thấy giảng viên', 404);
  await audit(null, req.user.id, 'SET_QUOTA', 'lecturer', Number(req.params.id), null, String(max));
  res.json({ message: 'Đã cập nhật hạn mức' });
}

// Gán GVHD cho 1 thực tập trong transaction đã mở; khóa dòng GVHD để không vượt hạn mức (NFR-08)
async function assignInTx(c, actorId, internshipId, lecturerId, reason) {
  const [[it]] = await c.execute(
    `SELECT i.*, s.user_id student_user_id FROM internships i JOIN students s ON s.id = i.student_id
     WHERE i.id = ? FOR UPDATE`, [internshipId]);
  if (!it) throw new AppError(`Không tìm thấy thực tập #${internshipId}`, 404);
  if (it.status !== 'ACTIVE') throw new AppError(`Thực tập #${internshipId} không ở trạng thái Đang thực tập`, 409);
  if (it.lecturer_id === lecturerId) throw new AppError('Sinh viên đã được phân công GVHD này', 409);
  const changing = it.lecturer_id != null;
  if (changing && isBlank(reason)) throw new AppError('Đổi GVHD bắt buộc nhập lý do');
  const [[lec]] = await c.execute(
    `SELECT l.id, l.max_students, l.user_id, u.is_active FROM lecturers l JOIN users u ON u.id = l.user_id
     WHERE l.id = ? FOR UPDATE`, [lecturerId]);
  if (!lec) throw new AppError('Không tìm thấy giảng viên', 404);
  if (!lec.is_active) throw new AppError('Tài khoản giảng viên đang bị khóa', 409);
  const [[{ n }]] = await c.execute(LOAD_SQL, [lecturerId, it.period_id]);
  if (n >= lec.max_students) {
    throw new AppError(`Giảng viên đã đủ hạn mức (${n}/${lec.max_students}). Nâng hạn mức trước khi gán`, 409);
  }
  await c.execute('UPDATE internships SET lecturer_id = ? WHERE id = ?', [lecturerId, it.id]);
  await audit(c, actorId, changing ? 'CHANGE_LECTURER' : 'ASSIGN_LECTURER', 'internship', it.id,
    it.lecturer_id == null ? null : String(it.lecturer_id), String(lecturerId), reason || null);
  return { studentUserId: it.student_user_id, lecturerUserId: lec.user_id };
}

// FR-15: phân công / đổi GVHD (từng SV)
export async function assignLecturer(req, res) {
  const lecturerId = idOf(req.body.lecturerId);
  if (!lecturerId) throw new AppError('Chọn giảng viên');
  const reason = isBlank(req.body.reason) ? null : String(req.body.reason).trim().slice(0, 255);
  const r = await transaction((c) => assignInTx(c, req.user.id, Number(req.params.id), lecturerId, reason));
  safeNotify(r.studentUserId, 'Bạn đã được phân công GVHD', null, '/student/internship');
  safeNotify(r.lecturerUserId, 'Bạn được phân công hướng dẫn sinh viên mới', null, '/lecturer');
  res.json({ message: 'Đã phân công' });
}

// FR-15: phân công theo lô – tất cả hoặc không gì cả
export async function assignLecturerBatch(req, res) {
  const lecturerId = idOf(req.body.lecturerId);
  const ids = Array.isArray(req.body.internshipIds) ? [...new Set(req.body.internshipIds.map(Number))] : [];
  if (!lecturerId) throw new AppError('Chọn giảng viên');
  if (!ids.length || ids.some((x) => !idOf(x))) throw new AppError('Chọn ít nhất một sinh viên');
  const done = await transaction(async (c) => {
    const out = [];
    for (const id of ids) out.push(await assignInTx(c, req.user.id, id, lecturerId, null));
    return out;
  });
  done.forEach((r) => safeNotify(r.studentUserId, 'Bạn đã được phân công GVHD', null, '/student/internship'));
  if (done[0]) safeNotify(done[0].lecturerUserId, `Bạn được phân công ${done.length} sinh viên mới`, null, '/lecturer');
  res.json({ message: `Đã phân công ${done.length} sinh viên` });
}

// FR-14: danh sách nguyện vọng
export async function listWishes(req, res) {
  const periodId = idOf(req.query.periodId);
  res.json(await query(
    `SELECT w.*, u.full_name student_name, s.student_code, lu.full_name lecturer_name, l.max_students,
            i.id internship_id, i.lecturer_id current_lecturer_id
     FROM lecturer_wishes w
     JOIN students s ON s.id = w.student_id JOIN users u ON u.id = s.user_id
     JOIN lecturers l ON l.id = w.lecturer_id JOIN users lu ON lu.id = l.user_id
     LEFT JOIN internships i ON i.student_id = s.id AND i.status = 'ACTIVE'
     WHERE (? IS NULL OR s.period_id = ?) ORDER BY s.student_code, w.priority`, [periodId, periodId]));
}

// FR-14 / BR-11: duyệt NV1 rồi NV2 theo hạn mức, chạy trong 1 transaction có khóa (NFR-08)
export async function approveWishes(req, res) {
  const pid = idOf(req.body.periodId);
  if (!pid) throw new AppError('Chọn đợt thực tập');
  const [period] = await query('SELECT * FROM internship_periods WHERE id = ?', [pid]);
  if (!period) throw new AppError('Không tìm thấy đợt', 404);
  const today = new Date().toLocaleDateString('sv-SE');
  if (period.wish_deadline && period.wish_deadline >= today) {
    throw new AppError(`Chưa hết hạn đăng ký nguyện vọng (${period.wish_deadline})`, 409);
  }

  const result = await transaction(async (c) => {
    const [lecs] = await c.execute(
      `SELECT l.id, l.max_students, l.user_id FROM lecturers l JOIN users u ON u.id = l.user_id
       WHERE u.is_active = 1 ORDER BY l.id FOR UPDATE`);
    const room = {};
    for (const l of lecs) {
      const [[{ n }]] = await c.execute(LOAD_SQL, [l.id, pid]);
      room[l.id] = l.max_students - n;
    }
    const [wishes] = await c.execute(
      `SELECT w.id, w.student_id, w.lecturer_id, w.priority, i.id internship_id, s.user_id student_user_id
       FROM lecturer_wishes w JOIN students s ON s.id = w.student_id
       JOIN internships i ON i.student_id = s.id AND i.status = 'ACTIVE' AND i.lecturer_id IS NULL AND i.period_id = ?
       WHERE w.status = 'PENDING' ORDER BY w.priority, w.created_at, w.id FOR UPDATE`, [pid]);
    const assigned = new Map(); // student_id -> lecturer_id
    const lecUser = Object.fromEntries(lecs.map((l) => [l.id, l.user_id]));
    for (const w of wishes) {
      if (assigned.has(w.student_id)) continue;
      if ((room[w.lecturer_id] ?? 0) <= 0) continue;
      room[w.lecturer_id] -= 1;
      assigned.set(w.student_id, w.lecturer_id);
      await c.execute('UPDATE internships SET lecturer_id = ? WHERE id = ?', [w.lecturer_id, w.internship_id]);
      await c.execute("UPDATE lecturer_wishes SET status = 'APPROVED' WHERE id = ?", [w.id]);
      await audit(c, req.user.id, 'ASSIGN_LECTURER', 'internship', w.internship_id, null, String(w.lecturer_id),
        `Duyệt nguyện vọng ${w.priority}`);
    }
    // Nguyện vọng còn lại: không được duyệt -> Khoa phân công sau
    const ids = wishes.filter((w) => assigned.get(w.student_id) !== w.lecturer_id).map((w) => w.id);
    if (ids.length) {
      await c.execute(`UPDATE lecturer_wishes SET status = 'REJECTED' WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
    }
    const students = new Set(wishes.map((w) => w.student_id));
    return {
      approved: assigned.size,
      notApproved: students.size - assigned.size,
      notices: wishes.filter((w) => assigned.get(w.student_id) === w.lecturer_id)
        .map((w) => [w.student_user_id, lecUser[w.lecturer_id]]),
      // SV không có nguyện vọng nào được duyệt -> báo để biết Khoa sẽ phân công
      declined: [...new Map(wishes.filter((w) => !assigned.has(w.student_id)).map((w) => [w.student_id, w.student_user_id])).values()],
    };
  });
  for (const [studentUser, lecturerUser] of result.notices) {
    safeNotify(studentUser, 'Nguyện vọng GVHD của bạn đã được duyệt', null, '/student/internship');
    safeNotify(lecturerUser, 'Bạn có sinh viên mới từ nguyện vọng', null, '/lecturer');
  }
  for (const studentUser of result.declined) {
    safeNotify(studentUser, 'Nguyện vọng GVHD chưa được duyệt', 'Khoa sẽ phân công giảng viên cho bạn.', '/student/internship');
  }
  res.json({
    message: `Đã duyệt ${result.approved} SV; ${result.notApproved} SV chưa được duyệt, cần phân công`,
    approved: result.approved, notApproved: result.notApproved,
  });
}

// Thực tập: Đang thực tập -> Bỏ dở (bắt buộc lý do)
export async function dropInternship(req, res) {
  const reason = requireReason(req.body.reason, 'Đánh dấu bỏ dở');
  await transaction(async (c) => {
    const [[it]] = await c.execute('SELECT status FROM internships WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!it) throw new AppError('Không tìm thấy thực tập', 404);
    if (it.status !== 'ACTIVE') throw new AppError(`Không thể chuyển từ ${it.status} sang Bỏ dở`, 409);
    await c.execute("UPDATE internships SET status = 'DROPPED', status_note = ? WHERE id = ?", [reason, req.params.id]);
    await audit(c, req.user.id, 'DROP_INTERNSHIP', 'internship', Number(req.params.id), 'ACTIVE', 'DROPPED', reason);
  });
  res.json({ message: 'Đã đánh dấu bỏ dở' });
}

// =====================================================================
// FR-24: Chốt và mở khóa kết quả (BR-14, BR-15)
// =====================================================================
export async function listResults(req, res) {
  await autoEndInternships();
  const periodId = idOf(req.query.periodId);
  const settings = await getSettings();
  const rows = await query(
    `SELECT i.id, i.status, i.final_score, i.final_result, i.finalized_at, i.status_note,
            u.full_name student_name, s.student_code, p.name period_name,
            COALESCE(c.name, i.external_company_name) company_name, lu.full_name lecturer_name,
            (SELECT score FROM evaluations e WHERE e.internship_id = i.id AND e.type = 'COMPANY') company_score,
            (SELECT score FROM evaluations e WHERE e.internship_id = i.id AND e.type = 'LECTURER') lecturer_score
     FROM internships i JOIN students s ON s.id = i.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN internship_periods p ON p.id = i.period_id
     LEFT JOIN companies c ON c.id = i.company_id
     LEFT JOIN lecturers l ON l.id = i.lecturer_id LEFT JOIN users lu ON lu.id = l.user_id
     WHERE i.status IN ('ACTIVE','PENDING_EVAL','FINALIZED','DROPPED') AND (? IS NULL OR i.period_id = ?)
     ORDER BY FIELD(i.status,'PENDING_EVAL','FINALIZED','ACTIVE','DROPPED'), s.student_code`, [periodId, periodId]);
  res.json({
    weights: { company: settings.weight_company, lecturer: settings.weight_lecturer, pass: settings.pass_score },
    rows: rows.map((r) => ({
      ...r,
      preview_score: r.company_score != null && r.lecturer_score != null
        ? Math.round((r.company_score * settings.weight_company + r.lecturer_score * settings.weight_lecturer)) / 100
        : null,
    })),
  });
}

export async function finalizeResult(req, res) {
  const settings = await getSettings();
  const out = await transaction(async (c) => {
    const [[it]] = await c.execute(
      `SELECT i.*, s.user_id student_user_id FROM internships i JOIN students s ON s.id = i.student_id
       WHERE i.id = ? FOR UPDATE`, [req.params.id]);
    if (!it) throw new AppError('Không tìm thấy thực tập', 404);
    if (it.status !== 'PENDING_EVAL') {
      throw new AppError(it.status === 'FINALIZED' ? 'Kết quả đã chốt (BR-15)' : `Chỉ chốt được khi Chờ đánh giá (hiện: ${it.status})`, 409);
    }
    const [evals] = await c.execute('SELECT type, score FROM evaluations WHERE internship_id = ?', [it.id]);
    const score = Object.fromEntries(evals.map((e) => [e.type, Number(e.score)]));
    const missing = [];
    if (score.COMPANY == null) missing.push('phiếu đánh giá doanh nghiệp');
    if (score.LECTURER == null) missing.push('điểm GVHD');
    if (missing.length) throw new AppError(`Chưa chốt được, còn thiếu: ${missing.join(', ')} (BR-14)`, 409);
    // BR-14: điểm = DN × w1 + GVHD × w2
    const total = Math.round(score.COMPANY * settings.weight_company + score.LECTURER * settings.weight_lecturer) / 100;
    const result = total >= settings.pass_score ? 'PASS' : 'FAIL';
    await c.execute(
      `UPDATE internships SET status = 'FINALIZED', final_score = ?, final_result = ?, finalized_at = NOW(),
         finalized_by = ? WHERE id = ?`, [total, result, req.user.id, it.id]);
    await audit(c, req.user.id, 'FINALIZE_RESULT', 'internship', it.id, 'PENDING_EVAL', 'FINALIZED',
      `Điểm ${total} – ${result}`);
    return { total, result, studentUserId: it.student_user_id };
  });
  safeNotify(out.studentUserId, 'Kết quả thực tập đã được chốt', null, '/student/internship');
  res.json({ message: 'Đã chốt kết quả', score: out.total, result: out.result });
}

export async function unlockResult(req, res) {
  const reason = requireReason(req.body.reason, 'Mở khóa kết quả');
  await transaction(async (c) => {
    const [[it]] = await c.execute('SELECT status FROM internships WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!it) throw new AppError('Không tìm thấy thực tập', 404);
    if (it.status !== 'FINALIZED') throw new AppError('Kết quả chưa chốt, không cần mở khóa', 409);
    await c.execute(
      `UPDATE internships SET status = 'PENDING_EVAL', final_score = NULL, final_result = NULL, finalized_at = NULL, finalized_by = NULL
       WHERE id = ?`, [req.params.id]);
    await audit(c, req.user.id, 'UNLOCK_RESULT', 'internship', Number(req.params.id), 'FINALIZED', 'PENDING_EVAL', reason);
  });
  res.json({ message: 'Đã mở khóa kết quả' });
}

// =====================================================================
// Quản lý tài khoản (BR-20): tạo GVHD, khóa / mở mọi tài khoản
// =====================================================================
export async function listAccounts(req, res) {
  const kw = `%${req.query.q || ''}%`;
  const role = req.query.role || null;
  res.json(await query(
    `SELECT u.id, u.email, u.full_name, u.role, u.is_active, u.created_at, c.name company_name
     FROM users u LEFT JOIN companies c ON c.id = u.company_id
     WHERE (? IS NULL OR u.role = ?) AND (u.email LIKE ? OR u.full_name LIKE ?)
     ORDER BY u.role, u.full_name LIMIT 500`, [role, role, kw, kw]));
}

export async function createLecturer(req, res) {
  const { email, fullName, lecturerCode, department, password } = req.body;
  const max = req.body.maxStudents == null || req.body.maxStudents === ''
    ? (await getSettings()).lecturer_quota : Number(req.body.maxStudents);
  if (!isEmail(email)) throw new AppError('Email không hợp lệ');
  if (isBlank(fullName)) throw new AppError('Nhập họ tên');
  if (!/^[A-Za-z0-9]{2,20}$/.test(String(lecturerCode || ''))) throw new AppError('Mã GV 2–20 ký tự chữ/số');
  if (!Number.isInteger(max) || max < 0) throw new AppError('Hạn mức không hợp lệ');
  if (!password || String(password).length < 6) throw new AppError('Mật khẩu ban đầu tối thiểu 6 ký tự');
  const hash = await bcrypt.hash(String(password), 10);
  const id = await transaction(async (c) => {
    const [u] = await c.execute(
      "INSERT INTO users (email, password_hash, full_name, role) VALUES (?,?,?, 'LECTURER')",
      [email.trim().toLowerCase(), hash, String(fullName).trim()]);
    await c.execute('INSERT INTO lecturers (user_id, lecturer_code, department, max_students) VALUES (?,?,?,?)',
      [u.insertId, lecturerCode, department || null, max]);
    await audit(c, req.user.id, 'CREATE_LECTURER', 'user', u.insertId);
    return u.insertId;
  });
  res.status(201).json({ id, message: 'Đã tạo tài khoản giảng viên' });
}

export async function setAccountActive(req, res) {
  const active = req.body.active ? 1 : 0;
  if (Number(req.params.id) === req.user.id) throw new AppError('Không thể tự khóa tài khoản của mình', 409);
  const reason = active ? (req.body.reason || null) : requireReason(req.body.reason, 'Khóa tài khoản');
  const r = await query('UPDATE users SET is_active = ? WHERE id = ?', [active, req.params.id]);
  if (!r.affectedRows) throw new AppError('Không tìm thấy tài khoản', 404);
  await audit(null, req.user.id, active ? 'UNLOCK_ACCOUNT' : 'LOCK_ACCOUNT', 'user', Number(req.params.id),
    null, active ? 'ACTIVE' : 'LOCKED', reason);
  res.json({ message: active ? 'Đã mở khóa tài khoản' : 'Đã khóa tài khoản' });
}

// NFR-06: xem nhật ký
export const listAuditLogs = async (req, res) => res.json(await query(
  `SELECT l.*, u.full_name actor_name FROM audit_logs l LEFT JOIN users u ON u.id = l.actor_id
   WHERE (? IS NULL OR l.entity = ?) AND (? IS NULL OR l.entity_id = ?)
   ORDER BY l.id DESC LIMIT 200`,
  [req.query.entity || null, req.query.entity || null, idOf(req.query.entityId), idOf(req.query.entityId)]));
