// Kiểm tra cấu hình SMTP trong .env: npm run mail:test -- dia-chi-nhan@example.com
import { env } from '../src/config/env.js';
import { pool } from '../src/config/db.js';
import { buildMail, sendMail, smtpOptions } from '../src/modules/common/mailer.js';

const to = process.argv[2] || process.env.MAIL_REDIRECT_TO;
try {
  if (!smtpOptions()) throw new Error('Chưa điền SMTP_HOST trong .env');
  if (!to) throw new Error('Thiếu địa chỉ nhận: npm run mail:test -- ten@example.com');
  await sendMail(buildMail({ to, name: 'bạn', title: 'Thử gửi email', body: 'Nhận được thư này là cấu hình SMTP đã đúng.', link: '/' }));
  console.log(`Đã gửi thư thử (link trong thư trỏ về ${env.clientUrl}). Không thấy thì xem mục Spam.`);
} catch (e) {
  console.error(e.code === 'EAUTH' ? 'Sai SMTP_USER hoặc SMTP_PASS. Với Gmail phải dùng Mật khẩu ứng dụng.' : `Không gửi được: ${e.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
