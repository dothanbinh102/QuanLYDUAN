import { query, transaction } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { getSettings, safeNotify } from '../school/school.service.js';
import { parseScore } from '../company/evaluation.criteria.js';
import { weekStatus } from './lecturer.week.js';

// Cột TEXT của MySQL chỉ chứa 65.535 byte: chặn trước để báo lỗi rõ thay vì 500
const MAX_COMMENT = 5000;
const checkLength = (s) => {
  if (s.length > MAX_COMMENT) throw new AppError(`Nhận xét tối đa ${MAX_COMMENT} ký tự`);
};

async function lecturerId(userId) {
  const [l] = await query('SELECT id FROM lecturers WHERE user_id = ?', [userId]);
  if (!l) throw new AppError('Không tìm thấy hồ sơ giảng viên', 404);
  return l.id;
}

// BR-16: GVHD chỉ thao tác trên thực tập của SV mình hướng dẫn.
// Không tồn tại -> 404; tồn tại nhưng thuộc GVHD khác -> 403 (US-06).
async function ownInternship(userId, internshipId) {
  const [it] = await query('SELECT id, lecturer_id FROM internships WHERE id = ?', [internshipId]);
  if (!it) throw new AppError('Không tìm thấy thực tập', 404);
  if (it.lecturer_id !== await lecturerId(userId)) {
    throw new AppError('Không có quyền với sinh viên này', 403);
  }
  return it;
}

// FR-16: danh sách SV mình hướng dẫn (BR-16) kèm tình trạng báo cáo tuần (US-06) và điểm (FR-23)
export async function myStudents(req, res) {
  const rows = await query(
    `SELECT i.id internship_id, i.status, i.final_score, i.final_result,
            COALESCE(i.start_date, p.start_date) start_date, COALESCE(i.end_date, p.end_date) end_date,
            p.report_weekday, CURRENT_DATE() today,
            (SELECT GROUP_CONCAT(w.week_no) FROM weekly_reports w WHERE w.internship_id = i.id) submitted_weeks,
            u.full_name student_name, u.email, s.student_code, s.major, s.phone,
            COALESCE(c.name, i.external_company_name) company_name, mu.full_name mentor_name,
            (SELECT COUNT(*) FROM weekly_reports w WHERE w.internship_id = i.id) report_count,
            (SELECT COUNT(*) FROM weekly_reports w WHERE w.internship_id = i.id
               AND (w.lecturer_comment IS NULL OR w.lecturer_comment = '')) uncommented_count,
            el.score lecturer_score, el.comment lecturer_comment,
            ec.score company_score
     FROM internships i
     JOIN students s ON s.id = i.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN internship_periods p ON p.id = i.period_id
     LEFT JOIN companies c ON c.id = i.company_id
     LEFT JOIN users mu ON mu.id = i.mentor_user_id
     LEFT JOIN evaluations el ON el.internship_id = i.id AND el.type = 'LECTURER'
     LEFT JOIN evaluations ec ON ec.internship_id = i.id AND ec.type = 'COMPANY'
     WHERE i.lecturer_id = ?
     ORDER BY u.full_name`, [await lecturerId(req.user.id)]);
  const w = await getSettings();
  res.json(rows.map(({ report_weekday, today, submitted_weeks, ...r }) => {
    // Chỉ theo dõi hạn nộp khi SV còn đang thực tập
    const week = r.status === 'ACTIVE'
      ? weekStatus({ startDate: r.start_date, endDate: r.end_date, weekday: report_weekday, today,
        submittedWeeks: (submitted_weeks || '').split(',').filter(Boolean).map(Number) })
      : { status: null, missingWeeks: [] };
    return {
      ...r,
      week_status: week.status,
      missing_weeks: week.missingWeeks,
      // BR-14: điểm tạm tính, nhà trường mới là người chốt
      total_score: r.company_score != null && r.lecturer_score != null
        ? Math.round(r.company_score * w.weight_company + r.lecturer_score * w.weight_lecturer) / 100 : null,
    };
  }));
}

export async function reportsOf(req, res) {
  const it = await ownInternship(req.user.id, req.params.internshipId); // BR-16
  res.json(await query(
    'SELECT * FROM weekly_reports WHERE internship_id = ? ORDER BY week_no', [it.id]));
}

// FR-19
export async function commentReport(req, res) {
  const comment = typeof req.body.comment === 'string' ? req.body.comment.trim() : '';
  if (!comment) throw new AppError('Nhập nội dung nhận xét');
  checkLength(comment);
  const [wr] = await query(
    `SELECT w.internship_id, w.week_no, s.user_id student_user_id FROM weekly_reports w
     JOIN internships i ON i.id = w.internship_id JOIN students s ON s.id = i.student_id WHERE w.id = ?`, [req.params.id]);
  if (!wr) throw new AppError('Không tìm thấy báo cáo', 404);
  await ownInternship(req.user.id, wr.internship_id); // BR-16
  await query('UPDATE weekly_reports SET lecturer_comment = ? WHERE id = ?', [comment, req.params.id]);
  safeNotify(wr.student_user_id, `GVHD đã nhận xét báo cáo tuần ${wr.week_no}`, null, '/student/reports'); // FR-21
  res.json({ message: 'Đã nhận xét' });
}

// FR-23
export async function gradeFinal(req, res) {
  const score = parseScore(req.body.score);
  if (Number.isNaN(score)) throw new AppError('Điểm từ 0 đến 10');
  if (req.body.comment != null && typeof req.body.comment !== 'string') throw new AppError('Nhận xét không hợp lệ');
  const comment = (req.body.comment ?? '').trim();
  checkLength(comment);
  const it = await ownInternship(req.user.id, req.params.internshipId); // BR-16
  await transaction(async (conn) => {
    // BR-15: đã chốt thì khóa điểm; khóa dòng để không sửa điểm cùng lúc nhà trường chốt
    const [[row]] = await conn.execute('SELECT status FROM internships WHERE id = ? FOR UPDATE', [it.id]);
    if (!['ACTIVE', 'PENDING_EVAL'].includes(row.status)) {
      throw new AppError(row.status === 'FINALIZED'
        ? 'Kết quả đã chốt, cần nhà trường mở khóa để sửa điểm (BR-15)' : 'Thực tập ở trạng thái này không chấm điểm được', 409);
    }
    await conn.execute(
      `INSERT INTO evaluations (internship_id, evaluator_id, type, score, comment)
       VALUES (?,?, 'LECTURER', ?, ?)
       ON DUPLICATE KEY UPDATE score = VALUES(score), comment = VALUES(comment), evaluator_id = VALUES(evaluator_id)`,
      [it.id, req.user.id, score, comment || null]);
  });
  res.json({ message: 'Đã chấm điểm' });
}
