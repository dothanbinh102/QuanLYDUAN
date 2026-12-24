// Chạy ngay job hằng ngày mà không chờ tới giờ quét: npm run job:daily
import { pool } from '../src/config/db.js';
import { runDailyJob } from '../src/modules/common/dailyJob.js';
import { flushMail } from '../src/modules/common/mailer.js';

try {
  const { alerted } = await runDailyJob();
  console.log(`Đã quét xong, cảnh báo ${alerted} sinh viên trễ báo cáo.`);
  // Thông báo đóng bài được lưu nền, chờ chút cho kịp xếp hàng rồi gửi hết email mới đóng kết nối
  await new Promise((r) => { setTimeout(r, 1000); });
  await flushMail();
} finally {
  await pool.end();
}
