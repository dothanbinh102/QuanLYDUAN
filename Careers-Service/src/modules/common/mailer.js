// Gửi email cho thông báo (FR-21). Thư gửi nền: lỗi gửi chỉ ghi log, không làm hỏng thao tác chính (NFR-05).
// Chưa cấu hình SMTP_HOST thì chỉ in ra console, hệ thống vẫn chạy bình thường.
import nodemailer from 'nodemailer';
import { query } from '../../config/db.js';
import { env } from '../../config/env.js';

const RETRY_MS = 2000;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let transport; // tạo ở lần gửi đầu tiên
let queue = Promise.resolve(); // gửi lần lượt để không bị nhà cung cấp chặn vì mở nhiều kết nối

export function smtpOptions(e = process.env) {
  if (!e.SMTP_HOST) return null;
  const port = Number(e.SMTP_PORT || 465);
  return {
    host: e.SMTP_HOST,
    port,
    secure: port === 465,
    auth: e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASS } : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  };
}

// Dùng trong test để thay máy chủ SMTP thật
export const setTransport = (t) => { transport = t; };

function getTransport() {
  // Chạy test không bao giờ gửi thư thật, dù .env đã có SMTP
  if (transport === undefined && !process.env.NODE_TEST_CONTEXT) {
    const options = smtpOptions();
    transport = options && nodemailer.createTransport(options);
  }
  return transport || null;
}

export function buildMail({ to, name, title, body, link }) {
  const url = link
    ? (/^https?:\/\//i.test(link) ? link : `${env.clientUrl.replace(/\/$/, '')}/${String(link).replace(/^\//, '')}`)
    : null;
  const footer = 'Thư tự động từ THB Careers, vui lòng không trả lời.';
  const redirect = process.env.MAIL_REDIRECT_TO; // chạy thử: dồn mọi thư về một hộp thư
  return {
    from: process.env.MAIL_FROM || (process.env.SMTP_USER ? `THB Careers <${process.env.SMTP_USER}>` : 'THB Careers <no-reply@localhost>'),
    to: redirect || to,
    subject: `[THB Careers] ${title}${redirect ? ` (gửi cho ${to})` : ''}`,
    text: [`Chào ${name},`, title, body, url && `Xem chi tiết: ${url}`, footer].filter(Boolean).join('\n\n'),
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#1f2937;max-width:560px">
<p>Chào ${esc(name)},</p>
<p><strong>${esc(title)}</strong></p>
${body ? `<p>${esc(body)}</p>` : ''}
${url ? `<p><a href="${esc(url)}">Xem chi tiết trên THB Careers</a></p>` : ''}
<p style="font-size:13px;color:#6b7280">${footer}</p>
</div>`,
  };
}

// Gửi 1 thư, lỗi tạm thời (mạng) thì thử lại 1 lần; lỗi còn lại ném ra cho nơi gọi
export async function sendMail(message) {
  const t = getTransport();
  if (!t) throw new Error('Chưa cấu hình SMTP');
  try {
    return await t.sendMail(message);
  } catch (e) {
    if (e.code === 'EAUTH' || e.responseCode >= 500) throw e;
    await new Promise((r) => { setTimeout(r, RETRY_MS); });
    return t.sendMail(message);
  }
}

// Xếp thư của một thông báo vào hàng đợi. Không ném lỗi, không cần await.
export function emailNotification(userId, title, body = null, link = null) {
  if (!getTransport()) {
    if (!process.env.NODE_TEST_CONTEXT) console.log(`[email chưa cấu hình] người dùng ${userId}: ${title}`);
    return;
  }
  queue = queue.then(async () => {
    const [u] = await query('SELECT email, full_name FROM users WHERE id = ? AND is_active = 1', [userId]);
    if (u) await sendMail(buildMail({ to: u.email, name: u.full_name, title, body, link }));
  }).catch((e) => console.error(`Gửi email lỗi (người dùng ${userId}):`, e.message));
}

// Chờ gửi xong các thư đang xếp hàng (dùng cho script chạy một lần rồi thoát)
export const flushMail = () => queue;
