import { createHmac, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { query } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { buildMail, sendMail } from '../common/mailer.js';
import { clearRefreshCookie } from './auth.controller.js';

const key = createHmac('sha256', env.jwt.secret).update('thb-auth-password-reset').digest();
const windowMs = 15 * 60 * 1000;
const windowCapacity = 10000;
const ipRequests = new Map();
const accountRequests = new Map();
const confirmations = new Map();

function allowRequest(buckets, id, limit) {
  const now = Date.now();
  if (buckets.size >= windowCapacity) {
    for (const [bucketId, entry] of buckets) {
      if (entry.until <= now) buckets.delete(bucketId);
    }
  }
  let entry = buckets.get(id);
  if (!entry || entry.until <= now) {
    if (!entry && buckets.size >= windowCapacity) return false;
    entry = { count: 0, until: now + windowMs };
    buckets.set(id, entry);
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

const resetKey = (passwordHash) => createHmac('sha256', key).update(passwordHash).digest();
const reply = 'Nếu email thuộc tài khoản đang hoạt động, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu.';

function sendAccountMail(user, title, body, link) {
  // Thư khôi phục chỉ được gửi đến chính hộp thư của tài khoản.
  const redirect = process.env.MAIL_REDIRECT_TO?.trim().toLowerCase();
  if (redirect && redirect !== user.email.toLowerCase()) return;
  const message = buildMail({ to: user.email, name: user.full_name, title, body, link });
  void sendMail({ ...message, to: user.email, subject: '[THB Careers] ' + title })
    .catch(() => console.error('Không gửi được email đặt lại mật khẩu.'));
}

// FR-01 / BR-20: phản hồi giống nhau và gửi liên kết dùng một lần, mặc định 30 phút.
export async function requestPasswordReset(req, res) {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError('Email không hợp lệ');
  const ready = allowRequest(ipRequests, req.ip, 60) && allowRequest(accountRequests, email, 5);
  if (ready) {
    const [user] = await query('SELECT id, email, full_name, password_hash, is_active FROM users WHERE email = ?', [email]);
    if (user?.is_active) {
      const minutes = env.passwordResetMinutes;
      if (!Number.isSafeInteger(minutes) || minutes <= 0) throw new AppError('Chưa cấu hình thời hạn đặt lại mật khẩu', 503);
      const token = jwt.sign({ sub: String(user.id), jti: randomUUID() }, resetKey(user.password_hash), {
        algorithm: 'HS256', expiresIn: minutes * 60,
      });
      const url = new URL('/reset-password', env.clientUrl);
      url.hash = new URLSearchParams({ token }).toString();
      sendAccountMail(user, 'Đặt lại mật khẩu', 'Liên kết có hiệu lực ' + minutes + ' phút.', url.href);
    }
  }
  res.set('Cache-Control', 'no-store').status(202).json({ message: reply });
}

const invalidToken = () => new AppError('Liên kết đặt lại mật khẩu không hợp lệ, đã dùng hoặc đã hết hạn', 400);

export async function resetPassword(req, res) {
  if (!allowRequest(confirmations, req.ip, 60)) throw new AppError('Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.', 429);
  const { token, password, confirmation } = req.body || {};
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new AppError('Mật khẩu phải có ít nhất 8 ký tự và tối đa 72 byte');
  }
  if (password !== confirmation) throw new AppError('Mật khẩu nhập lại chưa khớp');
  if (typeof token !== 'string' || token.length > 1024) throw invalidToken();

  // Chỉ dùng sub chưa xác thực để tra khóa; kiểm tra chữ ký trước khi ghi dữ liệu.
  const id = jwt.decode(token)?.sub;
  if (typeof id !== 'string' || !/^[1-9]\d{0,9}$/.test(id)) throw invalidToken();
  const [user] = await query('SELECT id, email, full_name, password_hash, is_active FROM users WHERE id = ?', [id]);
  if (!user?.is_active) throw invalidToken();
  const previousHash = user.password_hash;
  try {
    jwt.verify(token, resetKey(previousHash), { algorithms: ['HS256'] });
  } catch {
    throw invalidToken();
  }

  const hash = await bcrypt.hash(password, 10);
  // Đổi hash bằng điều kiện khóa cũ để chỉ một yêu cầu cùng token có thể thành công.
  const result = await query(
    'UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ? AND is_active = 1',
    [hash, user.id, previousHash]);
  if (!result.affectedRows) throw invalidToken();
  clearRefreshCookie(res);
  sendAccountMail(user, 'Mật khẩu đã được cập nhật', 'Nếu bạn không thực hiện, hãy liên hệ nhà trường.');
  res.set('Cache-Control', 'no-store').json({ message: 'Đã đổi mật khẩu. Bạn có thể đăng nhập lại.' });
}
