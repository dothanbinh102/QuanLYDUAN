import { query } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';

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

export async function myStudents(req, res) {
  res.json(await query(
    `SELECT i.id internship_id, i.status, i.final_score, u.full_name student_name, s.student_code,
            COALESCE(c.name, i.external_company_name) company_name
     FROM internships i
     JOIN students s ON s.id = i.student_id JOIN users u ON u.id = s.user_id
     LEFT JOIN companies c ON c.id = i.company_id
     WHERE i.lecturer_id = ?`, [await lecturerId(req.user.id)]));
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
  const [wr] = await query('SELECT internship_id FROM weekly_reports WHERE id = ?', [req.params.id]);
  if (!wr) throw new AppError('Không tìm thấy báo cáo', 404);
  await ownInternship(req.user.id, wr.internship_id); // BR-16
  await query('UPDATE weekly_reports SET lecturer_comment = ? WHERE id = ?', [comment, req.params.id]);
  res.json({ message: 'Đã nhận xét' });
}

// FR-23
export async function gradeFinal(req, res) {
  const { comment } = req.body;
  const raw = req.body.score;
  const score = raw === '' || raw == null ? NaN : Number(raw);
  if (!Number.isFinite(score) || score < 0 || score > 10) throw new AppError('Điểm từ 0 đến 10');
  const it = await ownInternship(req.user.id, req.params.internshipId); // BR-16
  await query(
    `INSERT INTO evaluations (internship_id, evaluator_id, type, score, comment)
     VALUES (?,?, 'LECTURER', ?, ?)
     ON DUPLICATE KEY UPDATE score = VALUES(score), comment = VALUES(comment), evaluator_id = VALUES(evaluator_id)`,
    [it.id, req.user.id, score, comment || null]);
  res.json({ message: 'Đã chấm điểm' });
}
