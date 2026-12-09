// Tạo dữ liệu mẫu: npm run db:seed  (mật khẩu mọi tài khoản: 123456)
// Toàn bộ là dữ liệu giả lập (CLAUDE.md quy tắc 8).
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';

export async function seedData(c) {
  const hash = await bcrypt.hash('123456', 10);
  const ins = async (sql, params = []) => (await c.execute(sql, params))[0].insertId;
  const addUser = (email, name, role, companyId = null) =>
    ins('INSERT INTO users (email, password_hash, full_name, role, company_id) VALUES (?,?,?,?,?)',
      [email, hash, name, role, companyId]);

  await addUser('truong@thb.edu.vn', 'Phòng Quan hệ Doanh nghiệp', 'SCHOOL');

  // Đợt cũ đã hết thời gian (để demo chốt kết quả) và đợt sắp tới đang mở
  const oldP = await ins(
    `INSERT INTO internship_periods (name, start_date, end_date, placement_deadline, wish_deadline, status)
     VALUES ('Thực tập HK1 2026-2027','2026-09-07','2026-12-05','2026-09-01','2026-09-14','RUNNING')`);
  const p = await ins(
    `INSERT INTO internship_periods (name, start_date, end_date, placement_deadline, wish_deadline, status)
     VALUES ('Thực tập HK2 2026-2027','2027-01-05','2027-04-05','2026-12-28','2026-12-09','OPEN')`);

  // Giảng viên
  const addLecturer = async (email, name, code, dept, quota) => {
    const uid = await addUser(email, name, 'LECTURER');
    return ins('INSERT INTO lecturers (user_id, lecturer_code, department, max_students) VALUES (?,?,?,?)',
      [uid, code, dept, quota]);
  };
  const gvAn = await addLecturer('gv.an@thb.edu.vn', 'ThS. Nguyễn Văn An', 'GV001', 'Kỹ thuật phần mềm', 10);
  const gvHoa = await addLecturer('gv.hoa@thb.edu.vn', 'TS. Lê Thị Hoa', 'GV002', 'Hệ thống thông tin', 2);
  await addLecturer('gv.minh@thb.edu.vn', 'ThS. Phạm Quang Minh', 'GV003', 'Mạng máy tính', 5);

  // Sinh viên (tên giả)
  const addStudent = async (email, name, code, cls, major, periodId, finalYear = 0) => {
    const uid = await addUser(email, name, 'STUDENT');
    return ins(
      `INSERT INTO students (user_id, student_code, class_name, major, period_id, is_final_year)
       VALUES (?,?,?,?,?,?)`, [uid, code, cls, major, periodId, finalYear]);
  };
  const sv = {};
  sv.binh = await addStudent('sv.binh@thb.edu.vn', 'Trần Thị Bình', '2280600001', '22DTHA1', 'Kỹ thuật phần mềm', p);
  sv.cuong = await addStudent('sv.cuong@thb.edu.vn', 'Lý Văn Cường', '2280600002', '22DTHA1', 'Kỹ thuật phần mềm', p);
  sv.dung = await addStudent('sv.dung@thb.edu.vn', 'Hồ Thị Dung', '2280600003', '22DTHA2', 'Hệ thống thông tin', p, 1);
  sv.giang = await addStudent('sv.giang@thb.edu.vn', 'Võ Minh Giang', '2280600004', '22DTHA2', 'Hệ thống thông tin', p);
  sv.hai = await addStudent('sv.hai@thb.edu.vn', 'Đặng Văn Hải', '2280600005', '22DTHA3', 'Mạng máy tính', p, 1);
  sv.khoa = await addStudent('sv.khoa@thb.edu.vn', 'Bùi Anh Khoa', '2180600011', '21DTHA1', 'Kỹ thuật phần mềm', oldP, 1);
  sv.lan = await addStudent('sv.lan@thb.edu.vn', 'Ngô Thị Lan', '2180600012', '21DTHA1', 'Kỹ thuật phần mềm', oldP, 1);
  sv.my = await addStudent('sv.my@thb.edu.vn', 'Tạ Thị Mỹ', '2180600013', '21DTHA2', 'Hệ thống thông tin', oldP, 1);

  // Doanh nghiệp ở nhiều trạng thái xác minh
  const addCompany = async (email, hrName, name, tax, address, status, note = null) => {
    const uid = await addUser(email, hrName, 'COMPANY');
    const cid = await ins(
      `INSERT INTO companies (owner_user_id, name, tax_code, address, website, verify_status, verify_note)
       VALUES (?,?,?,?,?,?,?)`, [uid, name, tax, address, 'https://example.com', status, note]);
    await c.execute('UPDATE users SET company_id = ? WHERE id = ?', [cid, uid]);
    return { cid, uid };
  };
  const demo = await addCompany('hr@fpt-demo.vn', 'Lê HR', 'Công ty Demo Software', '0312345678', 'Quận 1, TP.HCM', 'VERIFIED');
  const mentorId = await addUser('mentor@fpt-demo.vn', 'Phạm Mentor', 'MENTOR', demo.cid);
  await addCompany('hr@abc-demo.vn', 'Trương HR', 'Công ty ABC Tech (demo)', '0398765432', 'Cầu Giấy, Hà Nội', 'PENDING');
  await addCompany('hr@xyz-demo.vn', 'Mai HR', 'Công ty XYZ Data (demo)', '0311112222', 'Hải Châu, Đà Nẵng', 'NEED_INFO',
    'Bổ sung giấy phép kinh doanh');
  const beta = await addCompany('hr@beta-demo.vn', 'Kiều HR', 'Công ty Beta Solutions (demo)', '0322223333', 'Quận 3, TP.HCM', 'VERIFIED');

  // Yêu cầu tuyển dụng ở nhiều trạng thái
  const addRequest = (cid, periodId, title, type, qty, status, submitted, note = null) => ins(
    `INSERT INTO job_requests (company_id, period_id, title, job_type, quantity, requirements, benefits, location, deadline, status, review_note, submitted_at)
     VALUES (?,?,?,?,?, 'Biết HTML/CSS/JS, làm việc nhóm', 'Thỏa thuận', 'TP.HCM', '2026-12-31', ?, ?, ?)`,
    [cid, periodId, title, type, qty, status, note, submitted]);
  const jrReact = await addRequest(demo.cid, p, 'Thực tập sinh ReactJS', 'INTERNSHIP', 3, 'APPROVED', '2026-11-20 09:00:00');
  const postReact = await ins(
    `INSERT INTO job_posts (request_id, title, major, period_id, status, published_at)
     VALUES (?, 'Thực tập sinh Frontend ReactJS', 'Kỹ thuật phần mềm', ?, 'PUBLISHED', '2026-11-24 10:00:00')`, [jrReact, p]);
  await addRequest(demo.cid, p, 'Thực tập sinh Kiểm thử', 'INTERNSHIP', 2, 'SUBMITTED', '2026-12-08 14:00:00');
  await addRequest(beta.cid, p, 'Lập trình viên Java (chính thức)', 'FULLTIME', 1, 'REVIEWING', '2026-12-07 08:30:00');
  const jrOld = await addRequest(beta.cid, oldP, 'Thực tập sinh Node.js', 'INTERNSHIP', 3, 'APPROVED', '2026-08-01 08:00:00');
  const postOld = await ins(
    `INSERT INTO job_posts (request_id, major, period_id, status, published_at, closed_at)
     VALUES (?, 'Kỹ thuật phần mềm', ?, 'CLOSED', '2026-08-04 08:00:00', '2026-09-01 00:00:00')`, [jrOld, oldP]);

  // Đơn ứng tuyển đợt mới
  const addApp = (post, student, status) =>
    ins('INSERT INTO applications (post_id, student_id, status) VALUES (?,?,?)', [post, student, status]);
  await addApp(postReact, sv.binh, 'SUBMITTED');
  await addApp(postReact, sv.giang, 'REVIEWING');
  const appCuong = await addApp(postReact, sv.cuong, 'ACCEPTED');

  // Thực tập đợt mới: Cường đã có nơi, chưa có GVHD, đã đăng ký 2 nguyện vọng
  await ins(`INSERT INTO internships (student_id, period_id, application_id, company_id, position, mentor_user_id, source, status)
             VALUES (?,?,?,?, 'Thực tập sinh Frontend ReactJS', ?, 'SYSTEM', 'ACTIVE')`,
  [sv.cuong, p, appCuong, demo.cid, mentorId]);
  await c.execute('INSERT INTO lecturer_wishes (student_id, lecturer_id, priority) VALUES (?,?,1), (?,?,2)',
    [sv.cuong, gvHoa, sv.cuong, gvAn]);
  // Dung khai báo nơi thực tập ngoài hệ thống, chờ Khoa xác nhận (FR-13)
  await ins(`INSERT INTO internships (student_id, period_id, external_company_name, external_proof_url, position, start_date, end_date, source)
             VALUES (?,?, 'Công ty Gamma Soft (demo)', 'https://example.com/giay-tiep-nhan.pdf', 'Thực tập sinh BA', '2027-01-05', '2027-04-05', 'EXTERNAL')`,
  [sv.dung, p]);

  // Đợt cũ: đã hết thời gian -> chờ đánh giá / chốt (FR-24)
  const oldIntern = async (student) => {
    const a = await addApp(postOld, student, 'ACCEPTED');
    return ins(`INSERT INTO internships (student_id, period_id, application_id, company_id, position, mentor_user_id, lecturer_id, start_date, end_date, source, status)
                VALUES (?,?,?,?, 'Thực tập sinh Node.js', NULL, ?, '2026-09-07', '2026-12-05', 'SYSTEM', 'ACTIVE')`,
    [student, oldP, a, beta.cid, gvAn]);
  };
  const iKhoa = await oldIntern(sv.khoa);
  const iLan = await oldIntern(sv.lan);
  const iMy = await oldIntern(sv.my);
  const [[gvAnUser]] = await c.execute('SELECT user_id FROM lecturers WHERE id = ?', [gvAn]);
  const evalRow = (it, by, type, score) => c.execute(
    'INSERT INTO evaluations (internship_id, evaluator_id, type, score, comment) VALUES (?,?,?,?, ?)',
    [it, by, type, score, 'Dữ liệu mẫu']);
  await evalRow(iKhoa, beta.uid, 'COMPANY', 8.5);
  await evalRow(iKhoa, gvAnUser.user_id, 'LECTURER', 8);
  await evalRow(iLan, beta.uid, 'COMPANY', 4);
  await evalRow(iLan, gvAnUser.user_id, 'LECTURER', 5);
  await evalRow(iMy, beta.uid, 'COMPANY', 7); // thiếu điểm GVHD -> không chốt được (BR-14)

  // Báo cáo tuần đợt cũ (cho chỉ số tỷ lệ nộp đúng hạn)
  for (const [it, late] of [[iKhoa, 0], [iKhoa, 0], [iLan, 1], [iLan, 0], [iMy, 0]]) {
    const [[{ n }]] = await c.execute('SELECT COUNT(*) n FROM weekly_reports WHERE internship_id = ?', [it]);
    await c.execute('INSERT INTO weekly_reports (internship_id, week_no, content, is_late) VALUES (?,?,?,?)',
      [it, n + 1, 'Việc đã làm / Kết quả / Kế hoạch tuần sau', late]);
  }
}

// Chạy trực tiếp: node database/seed.js
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { pool, transaction } = await import('../src/config/db.js');
  await transaction(seedData);
  console.log('Đã seed dữ liệu mẫu. Mật khẩu: 123456');
  await pool.end();
}
