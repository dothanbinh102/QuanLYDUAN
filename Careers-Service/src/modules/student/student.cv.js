import { createHmac, randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { query } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { currentStudent } from './student.controller.js';

const directory = resolve(process.env.STUDENT_CV_DIR || join(homedir(), '.thb-careers', 'cv'));
const key = createHmac('sha256', env.jwt.secret).update('thb-student-cv').digest();
const fileId = /^cv-[0-9a-f-]{36}\.pdf$/i;
export const maxCvSize = 5 * 1024 * 1024;

// FR-07 / BR-16: lưu CV riêng; mỗi lần tải lên tạo bản mới để giữ CV của đơn cũ.
export async function uploadCv(req, res) {
  const student = await currentStudent(req.user.id);
  const pdf = req.body;
  if (!Buffer.isBuffer(pdf) || pdf.length > maxCvSize
      || pdf.subarray(0, 5).toString() !== '%PDF-'
      || !pdf.subarray(-1024).includes('%%EOF')) {
    throw new AppError('Chọn tệp PDF hợp lệ, tối đa 5 MB', 400);
  }
  const name = 'cv-' + randomUUID() + '.pdf';
  const path = join(directory, name);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await writeFile(path, pdf, { flag: 'wx', mode: 0o600 });
  try {
    const result = await query('UPDATE students SET cv_url = ? WHERE id = ?', [name, student.id]);
    if (!result.affectedRows) throw new AppError('Không tìm thấy hồ sơ sinh viên', 404);
  } catch (error) {
    await unlink(path).catch(() => {});
    throw error;
  }
  res.status(201).json({ message: 'Đã lưu CV' });
}

function sendLink(res, name) {
  if (!name || !fileId.test(name)) throw new AppError('Chưa có CV PDF trên hệ thống. Vui lòng tải CV lên.', 404);
  // NFR-02: URL ký chỉ mở một tệp cụ thể, trong 15 phút.
  const token = jwt.sign({ sub: name }, key, { algorithm: 'HS256', expiresIn: '15m' });
  res.set('Cache-Control', 'no-store').json({ path: '/student/cv/download/' + token });
}

export async function ownCvLink(req, res) {
  const student = await currentStudent(req.user.id);
  sendLink(res, student.cv_url);
}

export async function applicationCvLink(req, res) {
  if (!/^\d+$/.test(req.params.id)) throw new AppError('Mã đơn không hợp lệ');
  const [application] = await query(
    `SELECT a.cv_url, jr.company_id, u.company_id viewer_company
     FROM applications a JOIN job_posts jp ON jp.id = a.post_id JOIN job_requests jr ON jr.id = jp.request_id
     JOIN users u ON u.id = ? AND u.is_active = 1 AND u.role = 'COMPANY' WHERE a.id = ?`,
    [req.user.id, req.params.id]);
  if (!application || application.company_id !== application.viewer_company) {
    throw new AppError('Bạn không có quyền mở CV của đơn này', 403);
  }
  sendLink(res, application.cv_url);
}

export function downloadCv(req, res, next) {
  let name;
  try {
    name = jwt.verify(req.params.token, key, { algorithms: ['HS256'] }).sub;
    if (typeof name !== 'string' || !fileId.test(name)) throw new Error('Invalid file');
  } catch {
    return next(new AppError('Liên kết CV đã hết hạn hoặc không hợp lệ', 403));
  }
  res.set({
    'Cache-Control': 'private, no-store',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
  });
  res.download(name, 'CV.pdf', { root: directory }, (error) => {
    if (error) next(error.status === 404 ? new AppError('Không tìm thấy tệp CV', 404) : error);
  });
}
