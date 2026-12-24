import app from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';
import { startDailyJob } from './modules/common/dailyJob.js';

try {
  await pool.query('SELECT 1');
  console.log('Đã kết nối MySQL');
} catch (e) {
  console.error('Không kết nối được MySQL:', e.message);
}
app.listen(env.port, () => {
  console.log(`Careers-Service chạy tại http://localhost:${env.port}`);
  startDailyJob(); // FR-20
});
