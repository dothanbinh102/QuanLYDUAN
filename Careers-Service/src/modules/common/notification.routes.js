import { Router } from 'express';
import { asyncHandler as h } from '../../utils/AppError.js';
import { requireAuth } from '../../middlewares/auth.js';
import { query } from '../../config/db.js';

const r = Router();
r.use(requireAuth);
r.get('/', h(async (req, res) =>
  res.json(await query('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
    [req.user.id]))));
r.patch('/:id/read', h(async (req, res) => {
  await query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  res.json({ message: 'ok' });
}));
export default r;

// Dùng ở module khác: await notify(userId, 'Tiêu đề', 'Nội dung', '/student/applications')
export const notify = (userId, title, body = null, link = null) =>
  query('INSERT INTO notifications (user_id, title, body, link) VALUES (?,?,?,?)', [userId, title, body, link]);
