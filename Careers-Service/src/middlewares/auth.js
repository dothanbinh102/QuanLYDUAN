import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

// Vai trò trong hệ thống
export const ROLES = {
  SCHOOL: 'SCHOOL',       // Nhà trường
  STUDENT: 'STUDENT',     // Sinh viên
  COMPANY: 'COMPANY',     // HR doanh nghiệp
  MENTOR: 'MENTOR',       // Mentor doanh nghiệp
  LECTURER: 'LECTURER',   // Giảng viên hướng dẫn
};

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new AppError('Chưa đăng nhập', 401));
  try {
    req.user = jwt.verify(token, env.jwt.secret); // { id, role, email }
    next();
  } catch {
    next(new AppError('Phiên đăng nhập hết hạn', 401));
  }
}

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError('Không có quyền truy cập', 403));
  }
  next();
};
