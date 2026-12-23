// Chạy ngay job hằng ngày mà không chờ tới giờ quét: npm run job:daily
import { pool } from '../src/config/db.js';
import { runDailyJob } from '../src/modules/common/dailyJob.js';

try {
  const { alerted } = await runDailyJob();
  console.log(`Đã quét xong, cảnh báo ${alerted} sinh viên trễ báo cáo.`);
} finally {
  await pool.end();
}
