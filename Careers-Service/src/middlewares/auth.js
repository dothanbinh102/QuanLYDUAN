import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { query } from '../config/db.js';
import { sessionVersion } from '../modules/auth/session.js';

// Vai trò trong hệ thống
export const ROLES = {
  SCHOOL: 'SCHOOL',       // Nhà trường
  STUDENT: 'STUDENT',     // Sinh viên
  COMPANY: 'COMPANY',     // HR doanh nghiệp
  MENTOR: 'MENTOR',       // Mentor doanh nghiệp
  LECTURER: 'LECTURER',   // Giảng viên hướng dẫn
};

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new AppError('Chưa đăng nhập', 401));
  let claims;
  try {
    claims = jwt.verify(token, env.jwt.secret, { algorithms: ['HS256'] });
  } catch {
    return next(new AppError('Phiên đăng nhập hết hạn', 401));
  }
  // BR-20: reset mật khẩu hoặc khóa tài khoản thu hồi token phiên mới ngay.
  // Access token đã cấp trước bản cập nhật có thể dùng tới lúc hết hạn (tối đa 15 phút).
  if (claims.version !== undefined) {
    try {
      const [user] = await query('SELECT is_active, password_hash FROM users WHERE id = ?', [claims.id]);
      if (!user?.is_active || claims.version !== sessionVersion(user.password_hash)) {
        return next(new AppError('Phiên đăng nhập không còn hiệu lực', 401));
      }
    } catch (error) {
      return next(error);
    }
  }
  req.user = claims;
  next();
}

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError('Không có quyền truy cập', 403));
  }
  next();
};
