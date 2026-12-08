import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../../config/db.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';

const sign = (u) => jwt.sign({ id: u.id, role: u.role, email: u.email }, env.jwt.secret, {
  expiresIn: env.jwt.expiresIn,
});
const publicUser = ({ password_hash, ...u }) => u;

export async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) throw new AppError('Nhập email và mật khẩu');
  const [user] = await query('SELECT * FROM users WHERE email = ?', [email]);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new AppError('Email hoặc mật khẩu không đúng', 401);
  }
  if (!user.is_active) throw new AppError('Tài khoản đã bị khóa', 403);
  res.json({ token: sign(user), user: publicUser(user) });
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
