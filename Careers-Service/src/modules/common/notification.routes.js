import { Router } from 'express';
import { AppError, asyncHandler as h } from '../../utils/AppError.js';
import { requireAuth } from '../../middlewares/auth.js';
import { query } from '../../config/db.js';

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
// conn: kết nối transaction (nếu thông báo phải được lưu cùng thao tác chính)
export const notify = (userId, title, body = null, link = null, conn = null) => {
  const sql = 'INSERT INTO notifications (user_id, title, body, link) VALUES (?,?,?,?)';
  const params = [userId, String(title).slice(0, 200), body, link];
  return conn ? conn.execute(sql, params) : query(sql, params);
};
