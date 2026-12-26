import { query, transaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { audit, safeNotify } from '../school/school.service.js';

// FR-21 / BR-16: người nhận phải là HR đang hoạt động của DN sở hữu bài.
async function hrRecipients(conn, companyId) {
  const [rows] = await conn.execute(
    "SELECT id FROM users WHERE company_id = ? AND role = 'COMPANY' AND is_active = 1", [companyId]);
  return rows;
}

async function notifyHr(recipients, title, body) {
  await Promise.all(recipients.map(({ id }) => safeNotify(id, title, body, '/company/applicants')));
}

const openStatuses = "'SUBMITTED','REVIEWING','INTERVIEW','OFFERED'";
const inScope = `((jr.job_type = 'INTERNSHIP' AND s.is_eligible = 1 AND ip.status = 'OPEN'
                   AND s.period_id = COALESCE(jp.period_id,jr.period_id)
                   AND (jp.major IS NULL OR jp.major = '' OR jp.major = s.major))
                OR (jr.job_type = 'FULLTIME' AND s.is_final_year = 1))`;
const candidateJoins = `JOIN job_requests jr ON jr.id = jp.request_id
                        JOIN companies c ON c.id = jr.company_id
                        LEFT JOIN internship_periods ip ON ip.id = COALESCE(jp.period_id,jr.period_id)`;
const openPost = `jp.status = 'PUBLISHED' AND c.verify_status = 'VERIFIED'
                  AND (jr.deadline IS NULL OR jr.deadline >= CURRENT_DATE())
                  AND (SELECT COUNT(*) FROM applications WHERE post_id = jp.id AND status = 'ACCEPTED') < jr.quantity`;

export async function currentStudent(userId, conn) {
  const sql = 'SELECT * FROM students WHERE user_id = ?';
  const [student] = conn ? (await conn.execute(sql + ' FOR UPDATE', [userId]))[0] : await query(sql, [userId]);
  if (!student) throw new AppError('Không tìm thấy hồ sơ sinh viên', 404);
  return student;
}

function optionalText(value, max, label) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || value.trim().length > max) throw new AppError(label + ' không hợp lệ');
  return value.trim() || null;
}

function date(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new AppError('Ngày không hợp lệ');
  const parsed = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== value) throw new AppError('Ngày không hợp lệ');
  return value;
}

function documentUrl(value) {
  const url = optionalText(value, 255, 'Đường dẫn tài liệu');
  if (url && !URL.canParse(url)) throw new AppError('Đường dẫn tài liệu không hợp lệ');
  if (url && !['https:', 'http:'].includes(new URL(url).protocol)) throw new AppError('Chỉ dùng đường dẫn HTTP hoặc HTTPS');
  return url;
}

function positiveId(value) {
  return (typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value)))
    && Number.isSafeInteger(Number(value)) && Number(value) > 0;
}

export async function getProfile(req, res) {
  const student = await currentStudent(req.user.id);
  const [user] = await query('SELECT full_name, email FROM users WHERE id = ?', [req.user.id]);
  const { cv_url, ...profile } = student;
  res.json({ ...profile, ...user, has_cv: Boolean(cv_url) });
}

export async function updateProfile(req, res) {
  await currentStudent(req.user.id);
  const { phone, skills } = req.body;
  await query('UPDATE students SET phone = ?, skills = ? WHERE user_id = ?', [
    optionalText(phone, 20, 'Số điện thoại'), optionalText(skills, 8000, 'Kỹ năng'), req.user.id,
  ]);
  res.json({ message: 'Đã lưu hồ sơ' });
}

// BR-05, BR-06: chỉ trả bài còn tuyển và đúng đối tượng.
export async function listPosts(req, res) {
  const student = await currentStudent(req.user.id);
  const term = optionalText(req.query.q, 200, 'Từ khóa') ?? '';
  const keyword = '%' + term + '%';
  const type = req.query.type || null;
  if (type && !['INTERNSHIP', 'FULLTIME'].includes(type)) throw new AppError('Loại vị trí không hợp lệ');
  res.json(await query(
    `SELECT jp.id, COALESCE(jp.title,jr.title) title, jp.content, jr.job_type, jr.quantity,
            jr.location, jr.deadline, jr.requirements, jr.benefits, c.name company_name,
            EXISTS(SELECT 1 FROM applications WHERE post_id = jp.id AND student_id = s.id) applied
     FROM job_posts jp ${candidateJoins} JOIN students s ON s.id = ?
     WHERE ${openPost} AND ${inScope} AND (? IS NULL OR jr.job_type = ?)
       AND (COALESCE(jp.title,jr.title) LIKE ? OR c.name LIKE ?)
     ORDER BY jp.published_at DESC, jp.id DESC`, [student.id, type, type, keyword, keyword]));
}

// BR-07: khóa SV để giới hạn đơn song song; UNIQUE bảo vệ cặp SV và bài.
export async function apply(req, res) {
  const { postId, coverLetter } = req.body;
  if (!positiveId(postId)) throw new AppError('Bài đăng không hợp lệ');
  const note = optionalText(coverLetter, 8000, 'Thư ứng tuyển');
  const { id, hr, title } = await transaction(async (conn) => {
    const s = await currentStudent(req.user.id, conn);
    const [[post]] = await conn.execute(
      `SELECT jp.id, jr.job_type, jr.company_id, COALESCE(jp.title,jr.title) title,
              COALESCE(jp.period_id,jr.period_id) period_id
       FROM job_posts jp ${candidateJoins} JOIN students s ON s.id = ?
       WHERE jp.id = ? AND ${openPost} AND ${inScope} FOR UPDATE`, [s.id, postId]);
    if (!post) throw new AppError('Vị trí không còn tuyển hoặc không dành cho bạn', 409);
    const [[existing]] = await conn.execute('SELECT id FROM applications WHERE post_id = ? AND student_id = ?', [post.id, s.id]);
    if (existing) throw new AppError('Bạn đã nộp đơn cho vị trí này', 409);
    const [[limit]] = await conn.execute("SELECT value FROM settings WHERE `key` = 'max_open_applications'");
    const [[count]] = await conn.execute(
      `SELECT COUNT(*) total FROM applications a JOIN job_posts jp ON jp.id = a.post_id
       JOIN job_requests jr ON jr.id = jp.request_id
       WHERE a.student_id = ? AND COALESCE(jp.period_id,jr.period_id) <=> ?
         AND a.status IN (${openStatuses})`, [s.id, post.period_id]);
    if (!limit) throw new AppError('Chưa cấu hình giới hạn đơn ứng tuyển', 503);
    if (count.total >= Number(limit.value)) throw new AppError('Bạn đã đạt giới hạn đơn đang mở', 409);
    const [result] = await conn.execute(
      'INSERT INTO applications (post_id, student_id, cover_letter, cv_url) VALUES (?,?,?,?)',
      [post.id, s.id, note, s.cv_url]);
    await audit(conn, req.user.id, 'APPLICATION_SUBMIT', 'applications', result.insertId, null, 'SUBMITTED', 'Sinh viên nộp đơn');
    return { id: result.insertId, hr: await hrRecipients(conn, post.company_id), title: post.title };
  });
  await notifyHr(hr, 'Có đơn ứng tuyển mới', title);
  res.status(201).json({ id, message: 'Đã nộp đơn' });
}

export async function myApplications(req, res) {
  const s = await currentStudent(req.user.id);
  res.json(await query(
    `SELECT a.id, a.status, a.created_at, a.updated_at, COALESCE(jp.title,jr.title) title,
            jr.job_type, c.name company_name, iv.scheduled_at interview_at,
            iv.mode interview_mode, iv.location interview_location, iv.note interview_note,
            (a.status = 'CLOSED') auto_closed
     FROM applications a JOIN job_posts jp ON jp.id = a.post_id
     JOIN job_requests jr ON jr.id = jp.request_id JOIN companies c ON c.id = jr.company_id
     LEFT JOIN interviews iv ON iv.id = (SELECT i.id FROM interviews i WHERE i.application_id = a.id
                                         ORDER BY i.scheduled_at DESC, i.id DESC LIMIT 1)
     WHERE a.student_id = ? ORDER BY a.created_at DESC, a.id DESC`, [s.id]));
}

async function ownedApplication(conn, req, s) {
  if (!positiveId(req.params.id)) throw new AppError('Đơn không hợp lệ');
  const [[application]] = await conn.execute(
    `SELECT a.id, a.status, jp.id post_id, jr.job_type, jr.company_id, jr.quantity, COALESCE(jp.title,jr.title) title,
            COALESCE(jp.period_id,jr.period_id) period_id
     FROM applications a JOIN job_posts jp ON jp.id = a.post_id
     JOIN job_requests jr ON jr.id = jp.request_id WHERE a.id = ? AND a.student_id = ? FOR UPDATE`,
    [req.params.id, s.id]);
  if (!application) {
    const [[existing]] = await conn.execute('SELECT id FROM applications WHERE id = ?', [req.params.id]);
    throw new AppError(existing ? 'Bạn không có quyền với đơn này' : 'Không tìm thấy đơn', existing ? 403 : 404);
  }
  return application;
}

export async function withdraw(req, res) {
  await transaction(async (conn) => {
    const s = await currentStudent(req.user.id, conn);
    const app = await ownedApplication(conn, req, s);
    // BR-07: rút được cả khi đã mời phỏng vấn nếu chưa có kết quả.
    if (!['SUBMITTED', 'REVIEWING', 'INTERVIEW'].includes(app.status)) {
      throw new AppError('Không thể rút đơn ở trạng thái hiện tại', 409);
    }
    await conn.execute("UPDATE applications SET status = 'WITHDRAWN' WHERE id = ?", [app.id]);
    await audit(conn, req.user.id, 'APPLICATION_WITHDRAW', 'applications', app.id, app.status, 'WITHDRAWN', 'Sinh viên rút đơn');
  });
  res.json({ message: 'Đã rút đơn' });
}

async function acceptWithRetry(work) {
  // NFR-08: khi MySQL rollback vì deadlock, đánh giá lại offer trong transaction mới.
  for (let retries = 0; ; retries += 1) {
    try {
      return await transaction(work);
    } catch (error) {
      if (error.code !== 'ER_LOCK_DEADLOCK') throw error;
      if (retries === 2) throw new AppError('Vị trí đang được xử lý. Vui lòng tải lại và thử lại.', 409);
    }
  }
}

export async function acceptOffer(req, res) {
  const { type, hr, title } = await acceptWithRetry(async (conn) => {
    // BR-08 / NFR-08: mọi yêu cầu xác nhận của cùng SV phải qua khóa này.
    const s = await currentStudent(req.user.id, conn);
    const app = await ownedApplication(conn, req, s);
    if (app.status !== 'OFFERED') throw new AppError('Đơn chưa có kết quả trúng tuyển hoặc đã xử lý', 409);
    const [[accepted]] = await conn.execute("SELECT COUNT(*) total FROM applications WHERE post_id = ? AND status = 'ACCEPTED'", [app.post_id]);
    if (accepted.total >= app.quantity) throw new AppError('Vị trí đã đủ số lượng', 409);

    if (app.job_type === 'INTERNSHIP') {
      if (app.period_id !== s.period_id || !app.period_id) throw new AppError('Đơn không thuộc đợt hiện tại của bạn', 409);
      const [[existing]] = await conn.execute('SELECT id FROM internships WHERE student_id = ? AND active_key = ?', [s.id, app.period_id]);
      if (existing) throw new AppError('Bạn đã có hồ sơ thực tập trong đợt này', 409);
      const [internship] = await conn.execute(
        `INSERT INTO internships (student_id, period_id, application_id, company_id, position, source, status)
         VALUES (?,?,?,?,?, 'SYSTEM', 'ACTIVE')`, [s.id, app.period_id, app.id, app.company_id, app.title]);
      await audit(conn, req.user.id, 'INTERNSHIP_ACCEPT', 'internships', internship.insertId, null, 'ACTIVE', 'Sinh viên xác nhận nơi thực tập');
      const [others] = await conn.execute(
        `SELECT a.id, a.status FROM applications a JOIN job_posts jp ON jp.id = a.post_id
         JOIN job_requests jr ON jr.id = jp.request_id WHERE a.student_id = ? AND a.id <> ?
         AND jr.job_type = 'INTERNSHIP' AND COALESCE(jp.period_id,jr.period_id) = ?
         AND a.status IN (${openStatuses}) FOR UPDATE`, [s.id, app.id, app.period_id]);
      for (const other of others) {
        // BR-08: đơn thực tập còn mở của SV -> Đã đóng (CLOSED).
        await conn.execute("UPDATE applications SET status = 'CLOSED' WHERE id = ?", [other.id]);
        await audit(conn, req.user.id, 'APPLICATION_CLOSE_OTHER', 'applications', other.id,
          other.status, 'CLOSED', 'Đã xác nhận nơi thực tập khác');
      }
    }
    // BR-17: việc làm kết thúc tại xác nhận, không tạo hồ sơ thực tập.
    await conn.execute("UPDATE applications SET status = 'ACCEPTED' WHERE id = ?", [app.id]);
    await audit(conn, req.user.id, 'APPLICATION_ACCEPT', 'applications', app.id, app.status, 'ACCEPTED', 'Sinh viên xác nhận kết quả');
    if (accepted.total + 1 >= app.quantity) {
      const [closed] = await conn.execute(
        "UPDATE job_posts SET status = 'CLOSED', closed_at = NOW() WHERE id = ? AND status = 'PUBLISHED'", [app.post_id]);
      if (closed.affectedRows) {
        await audit(conn, req.user.id, 'POST_FILLED', 'job_posts', app.post_id, 'PUBLISHED', 'CLOSED', 'Đủ số lượng xác nhận');
      }
      // BR-05: đủ người thì đóng mọi đơn còn mở, kể cả offer chưa xác nhận.
      const [remaining] = await conn.execute(
        `SELECT id, status FROM applications WHERE post_id = ? AND status IN (${openStatuses}) FOR UPDATE`, [app.post_id]);
      for (const other of remaining) {
        await conn.execute("UPDATE applications SET status = 'CLOSED' WHERE id = ?", [other.id]);
        await audit(conn, req.user.id, 'APPLICATION_CLOSE_OTHER', 'applications', other.id, other.status, 'CLOSED', 'Bài đăng đã đủ số lượng');
      }
    }
    return { type: app.job_type, hr: await hrRecipients(conn, app.company_id), title: app.title };
  });
  await notifyHr(hr, type === 'FULLTIME' ? 'Ứng viên đã xác nhận nhận việc' : 'Sinh viên đã xác nhận nơi thực tập', title);
  res.json({ message: type === 'FULLTIME' ? 'Đã xác nhận nhận việc' : 'Đã xác nhận nơi thực tập' });
}

// docs/trang-thai.md mục 4: Trúng tuyển -> SV từ chối (DECLINED), chỉ SV chủ đơn, trạng thái cuối.
// Lý do không bắt buộc; lưu vào audit_logs (NFR-06). Không tạo Thực tập, không đóng đơn khác.
export async function declineOffer(req, res) {
  const reason = optionalText(req.body?.reason, 255, 'Lý do');
  const app = await transaction(async (conn) => {
    const s = await currentStudent(req.user.id, conn);
    const a = await ownedApplication(conn, req, s);
    if (a.status !== 'OFFERED') throw new AppError('Chỉ từ chối được đơn đang ở trạng thái Trúng tuyển', 409);
    await conn.execute("UPDATE applications SET status = 'DECLINED' WHERE id = ?", [a.id]);
    await audit(conn, req.user.id, 'APPLICATION_DECLINE', 'applications', a.id, a.status, 'DECLINED',
      reason || 'Sinh viên từ chối offer');
    return { ...a, hr: await hrRecipients(conn, a.company_id) };
  });
  // Báo HR sau khi transaction xong; lỗi thông báo không làm hỏng thao tác chính (NFR-05).
  await notifyHr(app.hr, 'Sinh viên từ chối offer', app.title + (reason ? ' – ' + reason : ''));
  res.json({ message: 'Đã từ chối offer' });
}

export async function getInternships(req, res) {
  const s = await currentStudent(req.user.id);
  res.json(await query(
    `SELECT i.id, i.source, i.status, i.status_note, i.position, COALESCE(i.start_date,p.start_date) start_date, COALESCE(i.end_date,p.end_date) end_date,
            i.period_id, p.name period_name, COALESCE(c.name,i.external_company_name) company_name,
            u.full_name lecturer_name,
            CASE WHEN i.status = 'FINALIZED' THEN i.final_score END final_score,
            CASE WHEN i.status = 'FINALIZED' THEN i.final_result END final_result
     FROM internships i LEFT JOIN internship_periods p ON p.id = i.period_id
     LEFT JOIN companies c ON c.id = i.company_id LEFT JOIN lecturers l ON l.id = i.lecturer_id
     LEFT JOIN users u ON u.id = l.user_id WHERE i.student_id = ?
     ORDER BY (i.period_id <=> ?) DESC, i.id DESC`, [s.id, s.period_id]));
}

// BR-09, BR-19: đề nghị bên ngoài giữ ở trạng thái chờ Nhà trường xác nhận.
export async function declareExternal(req, res) {
  const company = optionalText(req.body.companyName, 200, 'Tên doanh nghiệp');
  const position = optionalText(req.body.position, 200, 'Vị trí');
  const proof = documentUrl(req.body.proofUrl);
  const start = date(req.body.startDate);
  const end = date(req.body.endDate);
  if (!company || !proof || !start || !end) throw new AppError('Nhập doanh nghiệp, ngày thực tập và giấy tiếp nhận');
  if (start >= end) throw new AppError('Ngày kết thúc phải sau ngày bắt đầu');
  await transaction(async (conn) => {
    const s = await currentStudent(req.user.id, conn);
    const [[period]] = await conn.execute(
      "SELECT id FROM internship_periods WHERE id = ? AND status IN ('OPEN','RUNNING')", [s.period_id]);
    if (!period || !s.is_eligible) throw new AppError('Bạn chưa đủ điều kiện khai báo trong đợt này', 409);
    const [[existing]] = await conn.execute('SELECT id FROM internships WHERE student_id = ? AND active_key = ?', [s.id, s.period_id]);
    if (existing) throw new AppError('Bạn đã có hồ sơ thực tập trong đợt này', 409);
    const [result] = await conn.execute(
      `INSERT INTO internships (student_id, period_id, external_company_name, position, start_date, end_date,
                                external_proof_url, source) VALUES (?,?,?,?,?,?,?, 'EXTERNAL')`,
      [s.id, s.period_id, company, position, start, end, proof]);
    await audit(conn, req.user.id, 'INTERNSHIP_DECLARE', 'internships', result.insertId, null, 'PENDING_CONFIRM', 'Sinh viên khai báo nơi thực tập ngoài hệ thống');
  });
  res.status(201).json({ message: 'Đã gửi, chờ nhà trường xác nhận' });
}

async function wishContext(run, student) {
  const [period] = await run(
    `SELECT p.wish_deadline, (p.wish_deadline >= CURRENT_DATE()) in_time, i.lecturer_id,
            i.id internship_id, i.status
     FROM internship_periods p LEFT JOIN internships i ON i.period_id = p.id AND i.student_id = ?
       AND i.status IN ('ACTIVE','PENDING_EVAL','FINALIZED') WHERE p.id = ?`, [student.id, student.period_id]);
  const [limit] = await run("SELECT value FROM settings WHERE `key` = 'max_wishes'");
  const wishes = await run(
    `SELECT w.lecturer_id, w.priority, w.status, u.full_name FROM lecturer_wishes w
     JOIN lecturers l ON l.id = w.lecturer_id JOIN users u ON u.id = l.user_id
     WHERE w.student_id = ? ORDER BY w.priority`, [student.id]);
  return {
    deadline: period?.wish_deadline ?? null,
    maxWishes: Number(limit?.value ?? 0),
    editable: Boolean(period?.in_time && period.status === 'ACTIVE' && !period.lecturer_id
      && wishes.every((wish) => wish.status === 'PENDING') && Number(limit?.value) > 0),
    wishes,
  };
}

function availableLecturers(run, periodId) {
  return run(
    `SELECT l.id, u.full_name, l.department,
            l.max_students - COUNT(i.id) remaining
     FROM lecturers l JOIN users u ON u.id = l.user_id AND u.is_active = 1
     LEFT JOIN internships i ON i.lecturer_id = l.id AND i.period_id = ?
       AND i.status IN ('ACTIVE','PENDING_EVAL','FINALIZED')
     GROUP BY l.id, u.full_name, l.department, l.max_students
     HAVING remaining > 0 ORDER BY u.full_name, l.id`, [periodId]);
}

export async function getWishes(req, res) {
  const s = await currentStudent(req.user.id);
  const context = await wishContext(query, s);
  res.json({ ...context, lecturers: context.editable ? await availableLecturers(query, s.period_id) : [] });
}

// BR-10, BR-11: kiểm tra hạn và hạn mức ở backend, khóa SV khi thay danh sách.
export async function saveWishes(req, res) {
  const { lecturerIds } = req.body;
  if (!Array.isArray(lecturerIds) || !lecturerIds.every(positiveId)) throw new AppError('Danh sách nguyện vọng không hợp lệ');
  const ids = lecturerIds.map(Number);
  if (new Set(ids).size !== ids.length) throw new AppError('Nguyện vọng không được trùng');
  await transaction(async (conn) => {
    const s = await currentStudent(req.user.id, conn);
    const run = async (sql, params) => (await conn.execute(sql, params))[0];
    const context = await wishContext(run, s);
    if (!context.editable) throw new AppError('Chưa đủ điều kiện đăng ký hoặc đã hết hạn', 409);
    if (ids.length > context.maxWishes) throw new AppError('Vượt số nguyện vọng cho phép');
    const available = await availableLecturers(run, s.period_id);
    if (ids.some((id) => !available.some((lecturer) => lecturer.id === id))) {
      throw new AppError('Giảng viên không còn chỗ hoặc không khả dụng', 409);
    }
    await conn.execute('DELETE FROM lecturer_wishes WHERE student_id = ?', [s.id]);
    for (const [index, id] of ids.entries()) {
      await conn.execute('INSERT INTO lecturer_wishes (student_id, lecturer_id, priority) VALUES (?,?,?)', [s.id, id, index + 1]);
    }
    await audit(conn, req.user.id, 'LECTURER_WISH_SAVE', 'students', s.id, null, null, 'Cập nhật nguyện vọng GVHD');
  });
  res.json({ message: 'Đã lưu nguyện vọng' });
}

function reportSchedule(it, weekNo) {
  const start = Date.parse(it.start_date + 'T00:00:00Z');
  const end = Date.parse(it.end_date + 'T00:00:00Z');
  const day = 86400000;
  const maxWeeks = Math.ceil((end - start + day) / (7 * day));
  const weekStart = new Date(start + (weekNo - 1) * 7 * day);
  const offset = (it.report_weekday - (weekStart.getUTCDay() || 7) + 7) % 7;
  return {
    maxWeeks: Number.isFinite(maxWeeks) ? maxWeeks : 0,
    weekStart: Number.isFinite(+weekStart) ? weekStart.toISOString().slice(0, 10) : null,
    deadline: Number.isFinite(+weekStart) ? new Date(Math.min(+weekStart + offset * day, end)).toISOString().slice(0, 10) : null,
  };
}

const reportInternship = `SELECT i.id, i.status, COALESCE(i.start_date,p.start_date) start_date,
  COALESCE(i.end_date,p.end_date) end_date, p.report_weekday, CURRENT_DATE() today
  FROM internships i JOIN internship_periods p ON p.id = i.period_id
  WHERE i.student_id = ? AND i.period_id = ? AND i.status IN ('ACTIVE','PENDING_EVAL','FINALIZED')`;

export async function getWeeklyReports(req, res) {
  const s = await currentStudent(req.user.id);
  const [it] = await query(reportInternship, [s.id, s.period_id]);
  if (!it) return res.json({ reports: [], canSubmit: false, canRevise: false, maxWeeks: 0 });
  const { maxWeeks } = reportSchedule(it, 1);
  const reports = await query(
    `SELECT id, week_no, content, file_url, submitted_at, is_late, mentor_confirmed, needs_revision, mentor_note, lecturer_comment
     FROM weekly_reports WHERE internship_id = ? ORDER BY week_no`, [it.id]);
  res.json({
    reports, maxWeeks,
    canSubmit: it.status === 'ACTIVE' && it.today >= it.start_date,
    canRevise: ['ACTIVE', 'PENDING_EVAL'].includes(it.status),
  });
}

// BR-12: ghi đúng hạn/trễ theo lịch của đợt; báo cáo thuộc đúng hồ sơ SV.
export async function submitWeeklyReport(req, res) {
  const { weekNo } = req.body;
  const content = optionalText(req.body.content, 12000, 'Nội dung');
  const file = documentUrl(req.body.fileUrl);
  if (!positiveId(weekNo) || Number(weekNo) > 10000 || !content) throw new AppError('Nhập số tuần và nội dung báo cáo');
  const revised = await transaction(async (conn) => {
    const s = await currentStudent(req.user.id, conn);
    const [[it]] = await conn.execute(reportInternship + ' FOR UPDATE', [s.id, s.period_id]);
    if (!it || !['ACTIVE', 'PENDING_EVAL'].includes(it.status)) {
      throw new AppError('Hồ sơ thực tập hiện không nhận báo cáo', 409);
    }
    const [[existing]] = await conn.execute(
      `SELECT id, needs_revision, mentor_confirmed FROM weekly_reports
       WHERE internship_id = ? AND week_no = ? FOR UPDATE`, [it.id, weekNo]);
    if (existing) {
      // FR-17 / FR-18 / BR-12: nộp lại theo yêu cầu, giữ thời điểm và hạn của lần nộp đầu.
      if (!existing.needs_revision || existing.mentor_confirmed) throw new AppError('Bạn đã nộp báo cáo cho tuần này', 409);
      await conn.execute(
        'UPDATE weekly_reports SET content = ?, file_url = ?, needs_revision = 0 WHERE id = ?',
        [content, file, existing.id]);
      await audit(conn, req.user.id, 'WEEKLY_REPORT_RESUBMIT', 'weekly_reports', existing.id,
        'NEEDS_REVISION', 'SUBMITTED', 'Sinh viên nộp lại báo cáo theo yêu cầu của mentor');
      return true;
    }
    if (it.status !== 'ACTIVE') throw new AppError('Đợt thực tập đã kết thúc, chỉ có thể bổ sung báo cáo được yêu cầu', 409);
    const { maxWeeks, weekStart, deadline } = reportSchedule(it, Number(weekNo));
    if (Number(weekNo) > maxWeeks || it.today < weekStart) throw new AppError('Tuần báo cáo chưa bắt đầu hoặc ngoài kỳ thực tập', 409);
    await conn.execute(
      'INSERT INTO weekly_reports (internship_id, week_no, content, file_url, is_late) VALUES (?,?,?,?,?)',
      [it.id, weekNo, content, file, it.today > deadline]);
    return false;
  });
  res.status(revised ? 200 : 201).json({ message: revised ? 'Đã nộp lại báo cáo tuần' : 'Đã nộp báo cáo tuần' });
}
