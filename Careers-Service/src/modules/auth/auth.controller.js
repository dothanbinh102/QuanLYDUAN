import { createHmac } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../../config/db.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { sessionVersion } from './session.js';

const sign = (u) => jwt.sign({
  id: u.id, role: u.role, email: u.email, version: sessionVersion(u.password_hash),
}, env.jwt.secret, { expiresIn: env.jwt.expiresIn });
// NFR-01: dùng khóa riêng cho refresh token để token này không thể gọi API.
const refreshKey = createHmac('sha256', env.jwt.secret).update('thb-auth-refresh').digest();
const refreshCookie = 'thb_refresh';
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/api/auth',
};
const publicUser = ({ password_hash, ...u }) => u;

export async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) throw new AppError('Nhập email và mật khẩu');
  const [user] = await query('SELECT * FROM users WHERE email = ?', [email]);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new AppError('Email hoặc mật khẩu không đúng', 401);
  }
  if (!user.is_active) throw new AppError('Tài khoản đã bị khóa', 403);
  const refreshToken = jwt.sign({ sub: String(user.id), version: sessionVersion(user.password_hash) }, refreshKey, {
    algorithm: 'HS256',
    expiresIn: env.jwt.refreshSeconds,
  });
  res.cookie(refreshCookie, refreshToken, {
    ...cookieOptions,
    maxAge: env.jwt.refreshSeconds * 1000,
  });
  res.set('Cache-Control', 'no-store').json({ token: sign(user), user: publicUser(user) });
}

export async function refresh(req, res) {
  const cookie = (req.headers.cookie || '').split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(refreshCookie + '='));
  let session;
  try {
    const token = cookie?.slice(refreshCookie.length + 1);
    session = jwt.verify(token, refreshKey, { algorithms: ['HS256'] });
  } catch {
    throw new AppError('Phiên đăng nhập hết hạn', 401);
  }

  // BR-20: tài khoản đã khóa không được cấp access token mới.
  const [user] = await query('SELECT id, email, role, is_active, password_hash FROM users WHERE id = ?', [session.sub]);
  if (!user?.is_active || session.version !== sessionVersion(user.password_hash)) {
    throw new AppError('Phiên đăng nhập không còn hiệu lực', 401);
  }
  res.set('Cache-Control', 'no-store').json({ token: sign(user) });
}

export function clearRefreshCookie(res) {
  res.clearCookie(refreshCookie, cookieOptions);
}

export function logout(req, res) {
  clearRefreshCookie(res);
  res.status(204).end();
}

// Doanh nghiệp tự đăng ký -> trạng thái chờ trường xác minh
export async function registerCompany(req, res) {
  const { email, password, fullName, companyName, taxCode, address } = req.body;
  if (!email || !password || !companyName) throw new AppError('Thiếu thông tin bắt buộc');
  const hash = await bcrypt.hash(password, 10);
  const u = await query(
    "INSERT INTO users (email, password_hash, full_name, role) VALUES (?,?,?, 'COMPANY')",
    [email, hash, fullName || companyName]);
  const c = await query(
    'INSERT INTO companies (owner_user_id, name, tax_code, address) VALUES (?,?,?,?)',
    [u.insertId, companyName, taxCode || null, address || null]);
  await query('UPDATE users SET company_id = ? WHERE id = ?', [c.insertId, u.insertId]);
  res.status(201).json({ message: 'Đăng ký thành công, chờ nhà trường xác minh' });
}

export async function me(req, res) {
  const [user] = await query('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!user) throw new AppError('Không tìm thấy tài khoản', 404);
  res.json(publicUser(user));
}
