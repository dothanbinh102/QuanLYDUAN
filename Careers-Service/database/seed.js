// Tạo dữ liệu mẫu: npm run db:seed  (mật khẩu mọi tài khoản: 123456)
import bcrypt from 'bcryptjs';
import { pool, transaction } from '../src/config/db.js';

const hash = await bcrypt.hash('123456', 10);

await transaction(async (c) => {
  const addUser = async (email, name, role, companyId = null) => {
    const [r] = await c.execute(
      'INSERT INTO users (email, password_hash, full_name, role, company_id) VALUES (?,?,?,?,?)',
      [email, hash, name, role, companyId]);
    return r.insertId;
  };

  await addUser('truong@thb.edu.vn', 'Phòng Quan hệ Doanh nghiệp', 'SCHOOL');

  const [p] = await c.execute(
    "INSERT INTO internship_periods (name, start_date, end_date, status) VALUES ('Thực tập HK2 2026-2027','2027-01-05','2027-04-05','OPEN')");

  const gvId = await addUser('gv.an@thb.edu.vn', 'ThS. Nguyễn Văn An', 'LECTURER');
  await c.execute("INSERT INTO lecturers (user_id, lecturer_code, department) VALUES (?, 'GV001', 'Kỹ thuật phần mềm')", [gvId]);

  const svId = await addUser('sv.binh@thb.edu.vn', 'Trần Thị Bình', 'STUDENT');
  await c.execute(
    "INSERT INTO students (user_id, student_code, class_name, major, period_id) VALUES (?, '2280600001', '22DTHA1', 'Kỹ thuật phần mềm', ?)",
    [svId, p.insertId]);

  const hrId = await addUser('hr@fpt-demo.vn', 'Lê HR', 'COMPANY');
  const [co] = await c.execute(
    "INSERT INTO companies (owner_user_id, name, tax_code, address, verify_status) VALUES (?, 'Công ty Demo Software', '0312345678', 'Quận 1, TP.HCM', 'VERIFIED')",
    [hrId]);
  await c.execute('UPDATE users SET company_id = ? WHERE id = ?', [co.insertId, hrId]);
  await addUser('mentor@fpt-demo.vn', 'Phạm Mentor', 'MENTOR', co.insertId);

  const [jr] = await c.execute(
    "INSERT INTO job_requests (company_id, period_id, title, quantity, requirements, location, deadline, status) VALUES (?, ?, 'Thực tập sinh ReactJS', 3, 'Biết HTML/CSS/JS, React cơ bản', 'TP.HCM', '2026-12-31', 'APPROVED')",
    [co.insertId, p.insertId]);
  await c.execute('INSERT INTO job_posts (request_id) VALUES (?)', [jr.insertId]);
});

console.log('Đã seed dữ liệu mẫu. Mật khẩu: 123456');
await pool.end();
