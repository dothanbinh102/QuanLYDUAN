import { createHmac } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, transaction } from '../../config/db.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { audit, safeNotify } from '../school/school.service.js';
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

const clean = (v) => (typeof v === 'string' ? v.trim() : '');

// FR-04: doanh nghiệp tự đăng ký -> Chờ xác minh. BR-20: tài khoản HR chỉ được kích hoạt
// khi nhà trường xác minh hoặc yêu cầu bổ sung (verifyCompany), nên tạo ra ở trạng thái chưa đăng nhập được.
export async function registerCompany(req, res) {
  const body = req.body || {};
  const { password } = body;
  const email = clean(body.email).toLowerCase();
  const fullName = clean(body.fullName);
  const companyName = clean(body.companyName);
  const taxCode = clean(body.taxCode);
  const address = clean(body.address);
  const website = clean(body.website);

  // BR-01: mã số thuế và người liên hệ là căn cứ để nhà trường xác minh
  if (!email || !password || !fullName || !companyName || !taxCode) {
    throw new AppError('Nhập đủ email, mật khẩu, người liên hệ, tên doanh nghiệp và mã số thuế');
  }
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError('Email không hợp lệ');
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new AppError('Mật khẩu phải có ít nhất 8 ký tự và tối đa 72 byte');
  }
  for (const [label, value, max] of [
    ['Người liên hệ', fullName, 100], ['Tên doanh nghiệp', companyName, 200], ['Mã số thuế', taxCode, 20],
    ['Địa chỉ', address, 255], ['Website', website, 150],
  ]) if (value.length > max) throw new AppError(`${label} tối đa ${max} ký tự`);

  const hash = await bcrypt.hash(password, 10);
  try {
    await transaction(async (conn) => {
      const [u] = await conn.execute(
        "INSERT INTO users (email, password_hash, full_name, role, is_active) VALUES (?,?,?, 'COMPANY', 0)",
        [email, hash, fullName]);
      const [c] = await conn.execute(
        'INSERT INTO companies (owner_user_id, name, tax_code, address, website) VALUES (?,?,?,?,?)',
        [u.insertId, companyName, taxCode, address || null, website || null]);
      await conn.execute('UPDATE users SET company_id = ? WHERE id = ?', [c.insertId, u.insertId]);
      await audit(conn, u.insertId, 'COMPANY_REGISTER', 'company', c.insertId, null, 'PENDING');
    });
  } catch (e) {
    if (e.code !== 'ER_DUP_ENTRY') throw e;
    throw new AppError(/tax_code/.test(e.message) ? 'Mã số thuế này đã được đăng ký' : 'Email này đã được đăng ký', 409);
  }

  const school = await query("SELECT id FROM users WHERE role = 'SCHOOL' AND is_active = 1");
  school.forEach((u) => safeNotify(u.id, 'Doanh nghiệp mới chờ xác minh', companyName, '/school/companies'));
  res.status(201).json({ message: 'Đăng ký thành công, chờ nhà trường xác minh' });
}

export async function me(req, res) {
  const [user] = await query('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!user) throw new AppError('Không tìm thấy tài khoản', 404);
  res.json(publicUser(user));
}
