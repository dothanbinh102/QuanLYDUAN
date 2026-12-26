// Test tích hợp phần Nhà trường (Bình) trên CSDL MySQL thật, dùng DB riêng "<DB_NAME>_test".
// Tự tạo lại DB + dữ liệu mẫu trước khi chạy. Không kết nối được MySQL thì bỏ qua (skip).
// Chạy: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';

const u = (p) => new URL(`../${p}`, import.meta.url);
await import('dotenv/config');
process.env.DB_NAME = `${process.env.DB_NAME || 'thb_careers'}_test`;
const { env } = await import(u('src/config/env.js').href);

let ready = true;
try {
  const { database, ...conf } = env.db;
  const conn = await mysql.createConnection({ ...conf, multipleStatements: true });
  const sql = fs.readFileSync(u('database/schema.sql'), 'utf8').replaceAll('thb_careers', database);
  await conn.query(sql);
  await conn.end();
} catch (e) {
  ready = false;
  console.warn('Bỏ qua test Nhà trường – không kết nối được MySQL:', e.message);
}
const t = (name, fn) => test(name, { skip: !ready && 'không có MySQL' }, fn);

const dayStr = (offset) => { const d = new Date(); d.setDate(d.getDate() + offset); return d.toLocaleDateString('sv-SE'); };

let base, server, pool, q, school;
before(async () => {
  if (!ready) return;
  const db = await import(u('src/config/db.js').href);
  pool = db.pool;
  q = db.query;
  const { seedData } = await import(u('database/seed.js').href);
  await db.transaction(seedData);
  // Điều chỉnh mốc ngày dữ liệu mẫu theo CURRENT_DATE() để test chạy ổn định ở mọi ngày (local và GitHub Actions)
  await q(`UPDATE internship_periods SET start_date = CURDATE() - INTERVAL 100 DAY, end_date = CURDATE() - INTERVAL 10 DAY,
           placement_deadline = CURDATE() - INTERVAL 105 DAY, wish_deadline = CURDATE() - INTERVAL 90 DAY
           WHERE name = 'Thực tập HK1 2026-2027'`);
  await q(`UPDATE internships i JOIN internship_periods p ON p.id = i.period_id
           SET i.start_date = p.start_date, i.end_date = p.end_date
           WHERE p.name = 'Thực tập HK1 2026-2027'`);
  await q(`UPDATE internship_periods SET start_date = CURDATE() + INTERVAL 10 DAY, end_date = CURDATE() + INTERVAL 100 DAY,
           placement_deadline = CURDATE() + INTERVAL 2 DAY, wish_deadline = CURDATE() - INTERVAL 10 DAY
           WHERE name = 'Thực tập HK2 2026-2027'`);
  await q(`UPDATE job_requests jr JOIN internship_periods p ON p.id = jr.period_id
           SET jr.deadline = CURDATE() + INTERVAL 30 DAY WHERE p.name = 'Thực tập HK2 2026-2027'`);
  const app = (await import(u('src/app.js').href)).default;
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
  school = (await q("SELECT id FROM users WHERE email = 'truong@thb.edu.vn'"))[0].id;
});
after(async () => {
  server?.close();
  await pool?.end();
});

const tok = (id, role) => jwt.sign({ id, role, email: 'x' }, env.jwt.secret);
async function call(method, path, body, user = [school, 'SCHOOL']) {
  const headers = { 'content-type': 'application/json' };
  if (user) headers.authorization = `Bearer ${tok(...user)}`;
  const r = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, body: json };
}
const one = async (sql, p = []) => (await q(sql, p))[0];

// ---------- Phân quyền ----------
t('401 khi chưa đăng nhập, 403 khi không phải Nhà trường', async () => {
  for (const p of ['/school/dashboard', '/school/students', '/school/results', '/school/accounts']) {
    assert.equal((await call('GET', p, null, null)).status, 401, p);
    assert.equal((await call('GET', p, null, [1, 'STUDENT'])).status, 403, p);
    assert.equal((await call('GET', p, null, [1, 'LECTURER'])).status, 403, p);
  }
});

// ---------- FR-02 ----------
t('FR-02: tạo đợt, kiểm tra ngày, luồng trạng thái đợt', async () => {
  assert.equal((await call('POST', '/school/periods', { name: 'X', startDate: dayStr(120), endDate: dayStr(90) })).status, 400);
  assert.equal((await call('POST', '/school/periods',
    { name: 'X', startDate: dayStr(120), endDate: dayStr(210), placementDeadline: dayStr(150) })).status, 400,
  'hạn có nơi thực tập sau ngày bắt đầu');
  const r = await call('POST', '/school/periods',
    { name: 'Đợt hè 2027', startDate: dayStr(120), endDate: dayStr(210), placementDeadline: dayStr(110), wishDeadline: dayStr(125) });
  assert.equal(r.status, 201);
  assert.equal((await call('PATCH', `/school/periods/${r.body.id}/status`, { status: 'CLOSED' })).status, 409, 'DRAFT -> CLOSED');
  assert.equal((await call('PATCH', `/school/periods/${r.body.id}/status`, { status: 'OPEN' })).status, 200);
});

// ---------- FR-03 ----------
t('FR-03: file có dòng lỗi -> báo từng dòng, không nhập dòng nào', async () => {
  const { id: pid } = await one("SELECT id FROM internship_periods WHERE status = 'OPEN' LIMIT 1");
  const before = (await one('SELECT COUNT(*) n FROM students')).n;
  const r = await call('POST', '/school/students/import', {
    periodId: pid,
    rows: [
      { student_code: '2280609001', full_name: 'SV Một', email: 'sv1@demo.vn', is_final_year: 'Có' },
      { student_code: '', full_name: 'SV Hai', email: 'sai-email' },
      { student_code: '2280600001', full_name: 'Trùng MSSV', email: 'sv3@demo.vn' },
      { student_code: '2280609004', full_name: 'SV Bốn', email: 'sv4@demo.vn', is_final_year: 'có lẽ' },
    ],
  });
  assert.equal(r.status, 400);
  assert.deepEqual(r.body.errors.map((e) => e.line), [3, 4, 5]);
  assert.match(r.body.errors[0].errors.join(), /MSSV/);
  assert.match(r.body.errors[1].errors.join(), /đã tồn tại/);
  assert.equal((await one('SELECT COUNT(*) n FROM students')).n, before);
});

t('FR-03: file hợp lệ -> tạo tài khoản SV với cờ Năm cuối, mật khẩu ban đầu = MSSV', async () => {
  const { id: pid } = await one("SELECT id FROM internship_periods WHERE status = 'OPEN' LIMIT 1");
  const r = await call('POST', '/school/students/import', {
    periodId: pid,
    rows: [
      { student_code: '2280609001', full_name: 'SV Một', email: 'sv1@demo.vn', major: 'KTPM', is_final_year: 'Có' },
      { student_code: '2280609002', full_name: 'SV Hai', email: 'sv2@demo.vn', is_eligible: 'Không' },
    ],
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const s = await one("SELECT s.is_final_year, s.is_eligible FROM students s WHERE student_code = '2280609001'");
  assert.equal(s.is_final_year, 1);
  const login = await call('POST', '/auth/login', { email: 'sv1@demo.vn', password: '2280609001' }, null);
  assert.equal(login.status, 200);
});

// ---------- FR-04 ----------
t('FR-04: xác minh DN chờ duyệt, kích hoạt HR; bước chuyển trái phép -> 409', async () => {
  const co = await one("SELECT id, owner_user_id FROM companies WHERE verify_status = 'PENDING' LIMIT 1");
  await q('UPDATE users SET is_active = 0 WHERE id = ?', [co.owner_user_id]);
  assert.equal((await call('PATCH', `/school/companies/${co.id}/verify`, { action: 'NEED_INFO' })).status, 400, 'thiếu lý do');
  assert.equal((await call('PATCH', `/school/companies/${co.id}/verify`, { action: 'VERIFY' })).status, 200);
  assert.equal((await one('SELECT is_active FROM users WHERE id = ?', [co.owner_user_id])).is_active, 1, 'BR-20');
  assert.equal((await call('PATCH', `/school/companies/${co.id}/verify`, { action: 'VERIFY' })).status, 409);
  assert.equal((await call('PATCH', `/school/companies/${co.id}/verify`, { action: 'REJECT', reason: 'x' })).status, 409);
  assert.equal((await call('PATCH', '/school/companies/99999/verify', { action: 'VERIFY' })).status, 404);
});

t('BR-18: tạm khóa DN -> bài đang mở chuyển Tạm dừng; đơn giữ nguyên', async () => {
  const co = await one("SELECT id FROM companies WHERE name = 'Công ty Demo Software'");
  const appsBefore = await q('SELECT id, status FROM applications ORDER BY id');
  assert.equal((await call('PATCH', `/school/companies/${co.id}/verify`, { action: 'SUSPEND' })).status, 400, 'thiếu lý do');
  assert.equal((await call('PATCH', `/school/companies/${co.id}/verify`, { action: 'SUSPEND', reason: 'Vi phạm' })).status, 200);
  const posts = await q(`SELECT jp.status FROM job_posts jp JOIN job_requests jr ON jr.id = jp.request_id WHERE jr.company_id = ?`, [co.id]);
  assert.ok(posts.every((p) => p.status !== 'PUBLISHED'));
  assert.deepEqual(await q('SELECT id, status FROM applications ORDER BY id'), appsBefore);
  // Mở khóa và xuất bản lại để các test sau dùng
  assert.equal((await call('PATCH', `/school/companies/${co.id}/verify`, { action: 'UNSUSPEND' })).status, 200);
  const paused = await one("SELECT jp.id FROM job_posts jp JOIN job_requests jr ON jr.id = jp.request_id WHERE jr.company_id = ? AND jp.status = 'PAUSED'", [co.id]);
  assert.equal((await call('PATCH', `/school/posts/${paused.id}/status`, { action: 'RESUME' })).status, 200);
});

// ---------- FR-06 ----------
t('FR-06/US-02: duyệt yêu cầu tạo bài Bản nháp; SV không thấy bài chưa xuất bản', async () => {
  const jr = await one("SELECT id FROM job_requests WHERE status = 'SUBMITTED' LIMIT 1");
  assert.equal((await call('PATCH', `/school/job-requests/${jr.id}/review`, { action: 'APPROVE' })).status, 409, 'phải mở xử lý trước');
  assert.equal((await call('PATCH', `/school/job-requests/${jr.id}/review`, { action: 'START' })).status, 200);
  assert.equal((await call('PATCH', `/school/job-requests/${jr.id}/review`, { action: 'REJECT' })).status, 400, 'từ chối phải có lý do');
  const r = await call('PATCH', `/school/job-requests/${jr.id}/review`, { action: 'APPROVE' });
  assert.equal(r.status, 200);
  const post = await one('SELECT * FROM job_posts WHERE id = ?', [r.body.postId]);
  assert.equal(post.status, 'DRAFT');
  assert.equal(post.is_open, 0);
  assert.ok((await one('SELECT requirements FROM job_requests WHERE id = ?', [jr.id])).requirements, 'giữ yêu cầu gốc');

  const sv = await one("SELECT id FROM users WHERE email = 'sv.binh@thb.edu.vn'");
  const seen = async () => (await call('GET', '/student/posts', null, [sv.id, 'STUDENT'])).body.map((p) => p.id);
  assert.ok(!(await seen()).includes(post.id));

  assert.equal((await call('PATCH', `/school/posts/${post.id}/status`, { action: 'PUBLISH' })).status, 400, 'BR-06 chưa gắn ngành');
  const { id: pid } = await one("SELECT id FROM internship_periods WHERE status = 'OPEN' LIMIT 1");
  assert.equal((await call('PUT', `/school/posts/${post.id}`, { title: 'TTS Kiểm thử phần mềm', major: 'Kỹ thuật phần mềm', periodId: pid })).status, 200);
  assert.equal((await call('PATCH', `/school/posts/${post.id}/status`, { action: 'PUBLISH' })).status, 200);
  assert.ok((await seen()).includes(post.id));
  assert.equal((await call('PATCH', `/school/posts/${post.id}/status`, { action: 'PUBLISH' })).status, 409);
});

t('US-02: từ chối / yêu cầu bổ sung lưu lý do cho DN thấy', async () => {
  const jr = await one("SELECT id FROM job_requests WHERE status = 'REVIEWING' LIMIT 1");
  assert.equal((await call('PATCH', `/school/job-requests/${jr.id}/review`, { action: 'NEED_INFO', note: 'Ghi rõ mức phụ cấp' })).status, 200);
  const row = await one('SELECT status, review_note FROM job_requests WHERE id = ?', [jr.id]);
  assert.deepEqual(row, { status: 'NEED_INFO', review_note: 'Ghi rõ mức phụ cấp' });
});

t('BR-05: bài quá hạn nộp tự chuyển Đã đóng', async () => {
  const post = await one("SELECT jp.id, jr.id rid FROM job_posts jp JOIN job_requests jr ON jr.id = jp.request_id WHERE jp.status = 'PUBLISHED' LIMIT 1");
  await q("UPDATE job_requests SET deadline = '2020-01-01' WHERE id = ?", [post.rid]);
  await call('GET', '/school/posts');
  assert.equal((await one('SELECT status FROM job_posts WHERE id = ?', [post.id])).status, 'CLOSED');
  await q("UPDATE job_requests SET deadline = '2099-01-01' WHERE id = ?", [post.rid]);
});

// ---------- FR-13 ----------
t('FR-13/BR-19: xác nhận khai báo ngoài hệ thống; từ chối phải có lý do', async () => {
  const it = await one("SELECT id FROM internships WHERE status = 'PENDING_CONFIRM' LIMIT 1");
  assert.equal((await call('PATCH', `/school/internships/${it.id}/confirm`, { action: 'REJECT' })).status, 400);
  assert.equal((await call('PATCH', `/school/internships/${it.id}/confirm`, { action: 'CONFIRM' })).status, 200);
  assert.equal((await one('SELECT status FROM internships WHERE id = ?', [it.id])).status, 'ACTIVE');
  assert.equal((await call('PATCH', `/school/internships/${it.id}/confirm`, { action: 'CONFIRM' })).status, 409);
});

t('BR-08: CSDL chặn SV có 2 thực tập trong cùng một đợt', async () => {
  const it = await one("SELECT student_id, period_id FROM internships WHERE status = 'ACTIVE' AND period_id IS NOT NULL LIMIT 1");
  await assert.rejects(
    q("INSERT INTO internships (student_id, period_id, source, status) VALUES (?,?, 'EXTERNAL', 'PENDING_CONFIRM')", [it.student_id, it.period_id]),
    /Duplicate/);
});

// ---------- FR-14 ----------
t('FR-14/BR-11: duyệt NV1 theo hạn mức, SV và GVHD nhận thông báo', async () => {
  const { id: pid } = await one("SELECT id FROM internship_periods WHERE name = 'Thực tập HK2 2026-2027'");
  const r = await call('POST', '/school/wishes/approve', { periodId: pid });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.approved, 1);
  const cuong = await one(
    `SELECT i.lecturer_id, l.lecturer_code FROM internships i JOIN students s ON s.id = i.student_id
     JOIN lecturers l ON l.id = i.lecturer_id WHERE s.student_code = '2280600002'`);
  assert.equal(cuong.lecturer_code, 'GV002', 'được NV1');
  const w = await q("SELECT priority, status FROM lecturer_wishes ORDER BY priority");
  assert.deepEqual(w.map((x) => x.status), ['APPROVED', 'REJECTED']);
});

t('FR-14: chưa hết hạn đăng ký nguyện vọng -> 409', async () => {
  const { id } = await one("SELECT id FROM internship_periods WHERE name = 'Đợt hè 2027'");
  assert.equal((await call('POST', '/school/wishes/approve', { periodId: id })).status, 409);
});

// ---------- FR-15 ----------
t('FR-15/US-05: vượt hạn mức bị chặn, nâng hạn mức rồi gán được; đổi GVHD bắt buộc lý do', async () => {
  const hoa = await one("SELECT id FROM lecturers WHERE lecturer_code = 'GV002'");
  const an = await one("SELECT id FROM lecturers WHERE lecturer_code = 'GV001'");
  await call('PATCH', `/school/lecturers/${hoa.id}/quota`, { maxStudents: 1 }); // Hòa đã có 1 SV
  const dung = await one("SELECT i.id FROM internships i JOIN students s ON s.id = i.student_id WHERE s.student_code = '2280600003'");
  const r = await call('PATCH', `/school/internships/${dung.id}/lecturer`, { lecturerId: hoa.id });
  assert.equal(r.status, 409);
  assert.match(r.body.message, /hạn mức/);
  assert.equal((await call('PATCH', `/school/lecturers/${hoa.id}/quota`, { maxStudents: 2 })).status, 200);
  assert.equal((await call('PATCH', `/school/internships/${dung.id}/lecturer`, { lecturerId: hoa.id })).status, 200);
  assert.equal((await call('PATCH', `/school/internships/${dung.id}/lecturer`, { lecturerId: an.id })).status, 400, 'đổi không lý do');
  assert.equal((await call('PATCH', `/school/internships/${dung.id}/lecturer`, { lecturerId: an.id, reason: 'Đúng chuyên môn' })).status, 200);
  const log = await one("SELECT action, reason FROM audit_logs WHERE entity = 'internship' AND entity_id = ? ORDER BY id DESC LIMIT 1", [dung.id]);
  assert.deepEqual(log, { action: 'CHANGE_LECTURER', reason: 'Đúng chuyên môn' });
});

t('NFR-08: 2 lần gán đồng thời vào GVHD còn 1 chỗ -> chỉ 1 lần thành công', async () => {
  const { id: pid } = await one("SELECT id FROM internship_periods WHERE name = 'Thực tập HK2 2026-2027'");
  const minh = await one("SELECT id FROM lecturers WHERE lecturer_code = 'GV003'");
  await q('UPDATE lecturers SET max_students = 1 WHERE id = ?', [minh.id]);
  const ids = [];
  for (const code of ['2280600004', '2280600005']) {
    const s = await one('SELECT id FROM students WHERE student_code = ?', [code]);
    const r = await q("INSERT INTO internships (student_id, period_id, external_company_name, source, status) VALUES (?,?, 'DN test', 'EXTERNAL', 'ACTIVE')", [s.id, pid]);
    ids.push(r.insertId);
  }
  const results = await Promise.all(ids.map((id) => call('PATCH', `/school/internships/${id}/lecturer`, { lecturerId: minh.id })));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await one('SELECT COUNT(*) n FROM internships WHERE lecturer_id = ?', [minh.id])).n, 1);
});

t('FR-15: phân công theo lô là tất cả hoặc không', async () => {
  const minh = await one("SELECT id FROM lecturers WHERE lecturer_code = 'GV003'");
  const free = await q("SELECT id FROM internships WHERE status = 'ACTIVE' AND lecturer_id IS NULL");
  assert.equal(free.length, 1);
  const r = await call('POST', '/school/internships/assign-batch', { lecturerId: minh.id, internshipIds: free.map((x) => x.id) });
  assert.equal(r.status, 409, 'GV003 đã đủ hạn mức');
  assert.equal((await one('SELECT lecturer_id FROM internships WHERE id = ?', [free[0].id])).lecturer_id, null);
});

// ---------- FR-24 ----------
t('FR-24/US-07: thiếu điểm thành phần -> chặn và nêu phần thiếu', async () => {
  await call('GET', '/school/results'); // hết thời gian -> Chờ đánh giá
  const my = await one("SELECT i.id, i.status FROM internships i JOIN students s ON s.id = i.student_id WHERE s.student_code = '2180600013'");
  assert.equal(my.status, 'PENDING_EVAL');
  const r = await call('POST', `/school/results/${my.id}/finalize`);
  assert.equal(r.status, 409);
  assert.match(r.body.message, /điểm GVHD/);
});

t('FR-24/BR-14: điểm = DN × 50% + GVHD × 50%; đã chốt thì khóa; mở khóa phải có lý do và ghi nhật ký', async () => {
  const id = async (code) => (await one('SELECT i.id FROM internships i JOIN students s ON s.id = i.student_id WHERE s.student_code = ?', [code])).id;
  const khoa = await id('2180600011');
  const lan = await id('2180600012');
  let r = await call('POST', `/school/results/${khoa}/finalize`);
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.score, r.body.result], [8.25, 'PASS']);
  r = await call('POST', `/school/results/${lan}/finalize`);
  assert.deepEqual([r.body.score, r.body.result], [4.5, 'FAIL']);
  assert.equal((await call('POST', `/school/results/${khoa}/finalize`)).status, 409, 'đã chốt');
  assert.equal((await call('POST', `/school/results/${khoa}/unlock`, {})).status, 400);
  assert.equal((await call('POST', `/school/results/${khoa}/unlock`, { reason: 'Chấm lại' })).status, 200);
  const log = await one("SELECT action, reason FROM audit_logs WHERE entity = 'internship' AND entity_id = ? ORDER BY id DESC LIMIT 1", [khoa]);
  assert.deepEqual(log, { action: 'UNLOCK_RESULT', reason: 'Chấm lại' });
  assert.equal((await call('POST', `/school/results/${khoa}/unlock`, { reason: 'x' })).status, 409);
  assert.equal((await call('POST', `/school/results/${khoa}/finalize`)).status, 200);
});

t('Tham số: đổi trọng số phải tổng 100', async () => {
  assert.equal((await call('PUT', '/school/settings', { weight_company: 60 })).status, 400);
  assert.equal((await call('PUT', '/school/settings', { khong_co: 1 })).status, 400);
});

// ---------- FR-25 ----------
t('FR-25: dashboard đủ 9 chỉ số, mẫu số 0 trả null', async () => {
  const { id: oldP } = await one("SELECT id FROM internship_periods WHERE name = 'Thực tập HK1 2026-2027'");
  const r = await call('GET', `/school/dashboard?periodId=${oldP}`);
  assert.equal(r.status, 200);
  const m = r.body.metrics;
  assert.equal(Object.keys(m).length, 9);
  assert.equal(m.placementRate, 1, '3/3 SV đợt cũ có nơi thực tập');
  assert.equal(m.completionRate, 1 / 3, '1 Đạt / 3 đã bắt đầu');
  assert.equal(m.avgScore, (8.25 + 4.5) / 2);
  assert.equal(m.reportOnTimeRate, 4 / 5);
  assert.equal(m.hiredRate, null, 'không có SV năm cuối nộp đơn việc làm');
  const empty = await call('GET', '/school/dashboard?periodId=99999');
  assert.equal(empty.body.metrics.placementRate, null);
});

t('FR-25: xuất Excel (CSV có BOM, đúng cột)', async () => {
  const raw = await fetch(`${base}/school/export/results`, { headers: { authorization: `Bearer ${tok(school, 'SCHOOL')}` } });
  assert.equal(raw.status, 200);
  const bytes = Buffer.from(await raw.arrayBuffer());
  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'BOM để Excel đọc đúng tiếng Việt');
  assert.ok(bytes.subarray(3).toString('utf8').startsWith('MSSV,Họ tên'));
  assert.equal((await call('GET', '/school/export/khong-co')).status, 404);
});

// ---------- Tài khoản ----------
t('BR-20: tạo GVHD; khóa tài khoản phải có lý do, tài khoản khóa không đăng nhập được; không tự khóa mình', async () => {
  const r = await call('POST', '/school/accounts/lecturers',
    { email: 'gv.moi@thb.edu.vn', fullName: 'ThS. GV Mới', lecturerCode: 'GV009', password: 'matkhau1' });
  assert.equal(r.status, 201);
  assert.equal((await call('PATCH', `/school/accounts/${r.body.id}/active`, { active: false })).status, 400);
  assert.equal((await call('PATCH', `/school/accounts/${r.body.id}/active`, { active: false, reason: 'Nghỉ việc' })).status, 200);
  assert.equal((await call('POST', '/auth/login', { email: 'gv.moi@thb.edu.vn', password: 'matkhau1' }, null)).status, 403);
  assert.equal((await call('PATCH', `/school/accounts/${school}/active`, { active: false, reason: 'x' })).status, 409);
});

// ---------- Bổ sung: BR-19, đóng bài, hạn mức ----------

t('BR-19: từ chối khi còn dưới 5 ngày đến hạn thì lùi hạn thêm 5 ngày làm việc; còn xa hạn thì không lùi', async () => {
  const { addBusinessDays } = await import(u('src/modules/school/school.service.js').href);
  const period = await one("SELECT id, placement_deadline FROM internship_periods WHERE status = 'OPEN'");
  const stu = await one(
    `SELECT s.id FROM students s WHERE s.period_id = ? AND NOT EXISTS (
       SELECT 1 FROM internships i WHERE i.student_id = s.id AND i.status NOT IN ('REJECTED','DROPPED')) LIMIT 1`, [period.id]);
  assert.ok(stu, 'cần 1 SV chưa có nơi thực tập trong đợt OPEN của dữ liệu mẫu');
  const declare = async () => (await q(
    `INSERT INTO internships (student_id, period_id, external_company_name, external_proof_url, position, source)
     VALUES (?, ?, 'Công ty Thử nghiệm', 'https://example.com/giay.pdf', 'Thực tập sinh', 'EXTERNAL')`, [stu.id, period.id])).insertId;
  const reject = (id) => call('PATCH', `/school/internships/${id}/confirm`, { action: 'REJECT', reason: 'Giấy tiếp nhận không hợp lệ' });

  // Sát hạn (còn 2 ngày)
  const near = dayStr(2);
  await q('UPDATE internship_periods SET placement_deadline = ? WHERE id = ?', [near, period.id]);
  const r1 = await reject(await declare());
  assert.equal(r1.status, 200);
  const expected = addBusinessDays(near, 5);
  assert.equal(r1.body.extendedTo, expected);
  assert.equal(String((await one('SELECT placement_extended_until x FROM students WHERE id = ?', [stu.id])).x).slice(0, 10), expected);

  // Còn xa hạn (30 ngày): không lùi
  await q('UPDATE students SET placement_extended_until = NULL WHERE id = ?', [stu.id]);
  await q('UPDATE internship_periods SET placement_deadline = ? WHERE id = ?', [dayStr(30), period.id]);
  const r2 = await reject(await declare());
  assert.equal(r2.status, 200);
  assert.equal(r2.body.extendedTo, null);
  assert.equal((await one('SELECT placement_extended_until x FROM students WHERE id = ?', [stu.id])).x, null);

  await q('UPDATE internship_periods SET placement_deadline = ? WHERE id = ?', [period.placement_deadline, period.id]);
});

t('Đóng bài: các đơn chưa kết thúc của bài được đóng lại, đơn Trúng tuyển giữ nguyên (docs/trang-thai.md mục 5)', async () => {
  const post = await one("SELECT id FROM job_posts WHERE status = 'PUBLISHED' LIMIT 1");
  assert.ok(post, 'cần 1 bài đang xuất bản');
  const free = await q(
    `SELECT s.id FROM students s WHERE NOT EXISTS (
       SELECT 1 FROM applications a WHERE a.post_id = ? AND a.student_id = s.id) LIMIT 2`, [post.id]);
  assert.equal(free.length, 2, 'cần 2 SV chưa ứng tuyển bài này');
  const add = async (studentId, status) => (await q(
    'INSERT INTO applications (post_id, student_id, status) VALUES (?, ?, ?)', [post.id, studentId, status])).insertId;
  const open = await add(free[0].id, 'REVIEWING');
  const offered = await add(free[1].id, 'OFFERED');

  assert.equal((await call('PATCH', `/school/posts/${post.id}/status`, { action: 'CLOSE' })).status, 200);
  assert.equal((await one('SELECT status FROM applications WHERE id = ?', [open])).status, 'CLOSED');
  assert.equal((await one('SELECT status FROM applications WHERE id = ?', [offered])).status, 'OFFERED');
  const left = await one(
    "SELECT COUNT(*) n FROM applications WHERE post_id = ? AND status IN ('SUBMITTED','REVIEWING','INTERVIEW')", [post.id]);
  assert.equal(left.n, 0);
});

t('BR-10: không hạ hạn mức GVHD thấp hơn số SV đang hướng dẫn', async () => {
  const an = await one("SELECT id FROM lecturers WHERE lecturer_code = 'GV001'");
  const { peak } = await one(
    `SELECT COALESCE(MAX(n), 0) peak FROM (SELECT COUNT(*) n FROM internships
       WHERE lecturer_id = ? AND status IN ('ACTIVE','PENDING_EVAL','FINALIZED') GROUP BY period_id) t`, [an.id]);
  assert.ok(Number(peak) > 0, 'GV001 phải đang hướng dẫn ít nhất 1 SV trong dữ liệu mẫu');
  assert.equal((await call('PATCH', `/school/lecturers/${an.id}/quota`, { maxStudents: Number(peak) - 1 })).status, 409);
  assert.equal((await call('PATCH', `/school/lecturers/${an.id}/quota`, { maxStudents: Number(peak) })).status, 200);
  await call('PATCH', `/school/lecturers/${an.id}/quota`, { maxStudents: 10 });
});

t('FR-25: dashboard lọc theo GVHD và doanh nghiệp, số liệu khớp truy vấn trực tiếp', async () => {
  const an = await one("SELECT id FROM lecturers WHERE lecturer_code = 'GV001'");
  const direct = await one(
    `SELECT COUNT(DISTINCT student_id) n FROM internships
     WHERE lecturer_id = ? AND status IN ('ACTIVE','PENDING_EVAL','FINALIZED')`, [an.id]);
  const r = await call('GET', `/school/dashboard?lecturerId=${an.id}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.students, direct.n);
  const none = await call('GET', '/school/dashboard?companyId=99999');
  assert.equal(none.status, 200);
  assert.equal(none.body.students, 0);
});
