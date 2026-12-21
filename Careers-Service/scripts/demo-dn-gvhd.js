// Dữ liệu demo cho màn hình Doanh nghiệp (HR, mentor) và GVHD – của Toàn.
// Chạy SAU `npm run db:seed`:  npm run db:demo
// Chỉ thêm dữ liệu giả (NFR-02), không sửa schema, seed.js hay dữ liệu đang có. Chạy lại không tạo trùng.
import bcrypt from 'bcryptjs';
import { pool, transaction } from '../src/config/db.js';

const one = async (c, sql, p = []) => (await c.execute(sql, p))[0][0];

await transaction(async (c) => {
  const period = await one(c, `SELECT s.period_id FROM students s JOIN users u ON u.id = s.user_id
                               WHERE u.email = 'sv.binh@thb.edu.vn'`);
  const hr = await one(c, "SELECT company_id FROM users WHERE email = 'hr@fpt-demo.vn'");
  const mentor = await one(c, "SELECT id FROM users WHERE email = 'mentor@fpt-demo.vn'");
  const gv = await one(c, "SELECT id FROM lecturers WHERE lecturer_code = 'GV001'");
  const post = await one(c, `SELECT jp.id FROM job_posts jp JOIN job_requests jr ON jr.id = jp.request_id
                             WHERE jr.company_id = ? ORDER BY jp.id LIMIT 1`, [hr?.company_id ?? 0]);
  if (!period || !hr || !mentor || !gv || !post) throw new Error('Thiếu dữ liệu mẫu, chạy npm run db:seed trước');

  if (await one(c, "SELECT id FROM users WHERE email = 'sv.demo1@thb.edu.vn'")) {
    console.log('Đã có dữ liệu demo, bỏ qua.');
    return;
  }

  // Tạo SV giả lập, không đụng tài khoản sv.binh
  const hash = await bcrypt.hash('123456', 10);
  const addStudent = async (email, name, code) => {
    const [u] = await c.execute(
      "INSERT INTO users (email, password_hash, full_name, role) VALUES (?, ?, ?, 'STUDENT')", [email, hash, name]);
    const [st] = await c.execute(
      "INSERT INTO students (user_id, student_code, class_name, major, phone, period_id) VALUES (?, ?, '22DTHA1', 'Kỹ thuật phần mềm', '0900000000', ?)",
      [u.insertId, code, period.period_id]);
    return st.insertId;
  };
  const sv1 = await addStudent('sv.demo1@thb.edu.vn', 'Nguyễn Thị Demo', '2280699001');
  const sv2 = await addStudent('sv.demo2@thb.edu.vn', 'Lê Văn Demo', '2280699002');

  // SV demo 1: đã xác nhận -> đang thực tập, có mentor và GVHD, 2 báo cáo tuần
  const [app] = await c.execute(
    "INSERT INTO applications (post_id, student_id, status) VALUES (?, ?, 'ACCEPTED')", [post.id, sv1]);
  const [it] = await c.execute(
    `INSERT INTO internships (student_id, period_id, application_id, company_id, mentor_user_id, lecturer_id,
                              start_date, end_date, source, status)
     VALUES (?,?,?,?,?,?, '2027-01-05', '2027-04-05', 'SYSTEM', 'ACTIVE')`,
    [sv1, period.period_id, app.insertId, hr.company_id, mentor.id, gv.id]);
  await c.execute(
    `INSERT INTO weekly_reports (internship_id, week_no, content, submitted_at, mentor_confirmed, mentor_note, lecturer_comment)
     VALUES (?, 1, 'Việc đã làm: cài môi trường, đọc tài liệu dự án.
Kết quả: chạy được dự án mẫu.
Tuần sau: làm màn hình đăng nhập.',
             '2027-01-10 20:00:00', 1, 'Tốt', 'Báo cáo rõ ràng.'),
            (?, 2, 'Việc đã làm: màn hình đăng nhập bằng React.
Kết quả: xong giao diện, chưa nối API.
Tuần sau: nối API, viết test.',
             '2027-01-17 21:30:00', 0, NULL, NULL)`, [it.insertId, it.insertId]);

  // SV demo 2: đơn mới nộp, để thử xét đơn và đặt lịch phỏng vấn
  await c.execute("INSERT INTO applications (post_id, student_id, status) VALUES (?, ?, 'SUBMITTED')", [post.id, sv2]);

  console.log('Đã thêm dữ liệu demo DN + GVHD: sv.demo1@thb.edu.vn, sv.demo2@thb.edu.vn (mật khẩu 123456).');
});
await pool.end();
