import { Router } from 'express';
import { AppError, asyncHandler as h } from '../../utils/AppError.js';
import { requireAuth } from '../../middlewares/auth.js';
import { query } from '../../config/db.js';
import { emailNotification } from './mailer.js';

const r = Router();
r.use(requireAuth);
r.get('/', h(async (req, res) =>
  res.json(await query('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50',
    [req.user.id]))));
r.get('/unread-count', h(async (req, res) => {
  const [row] = await query('SELECT COUNT(*) count FROM notifications WHERE user_id = ? AND is_read = 0', [req.user.id]);
  res.json(row);
}));
r.patch('/read-all', h(async (req, res) => {
  await query('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [req.user.id]);
  res.json({ message: 'ok' });
}));
// Chỉ đánh dấu được thông báo của chính mình (BR-16)
r.patch('/:id/read', h(async (req, res) => {
  const [n] = await query('SELECT user_id FROM notifications WHERE id = ?', [req.params.id]);
  if (!n) throw new AppError('Không tìm thấy thông báo', 404);
  if (n.user_id !== req.user.id) throw new AppError('Không có quyền với thông báo này', 403);
  await query('UPDATE notifications SET is_read = 1 WHERE id = ?', [req.params.id]);
  res.json({ message: 'ok' });
}));
export default r;

// Dùng ở module khác: await notify(userId, 'Tiêu đề', 'Nội dung', '/student/applications')
// Lưu thông báo trong app rồi gửi email (FR-21).
// conn: kết nối transaction (nếu thông báo phải được lưu cùng thao tác chính). Khi đó chưa gửi email,
// vì transaction có thể bị hủy; nơi gọi tự gọi emailNotification(...) sau khi commit.
export const notify = async (userId, title, body = null, link = null, conn = null) => {
  const sql = 'INSERT INTO notifications (user_id, title, body, link) VALUES (?,?,?,?)';
  const safeLink = link != null ? String(link).slice(0, 255) : null;
  const params = [userId, String(title).slice(0, 200), body, safeLink];
  if (conn) return conn.execute(sql, params);
  const result = await query(sql, params);
  emailNotification(userId, title, body, safeLink);
  return result;
};
