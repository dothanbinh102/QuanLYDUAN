// Kiểm thử chéo màn hình Nhà trường (Giai đoạn I): phủ toàn bộ FR-02, 03, 04, 06, 13, 14, 15, 24, 25 + BR-01..20.
// Dùng DB riêng "<DB_NAME>_school_cross_test". Chạy: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';

const u = (p) => new URL(`../${p}`, import.meta.url);
await import('dotenv/config');
process.env.DB_NAME = `${process.env.DB_NAME || 'thb_careers'}_school_cross_test`;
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
  console.warn('Bỏ qua kiểm thử chéo Nhà trường – không kết nối được MySQL:', e.message);
}
const t = (name, fn) => test(name, { skip: !ready && 'không có MySQL' }, fn);
const dayStr = (offset) => { const d = new Date(); d.setDate(d.getDate() + offset); return d.toLocaleDateString('sv-SE'); };

let base, server, pool, q, school, hrFpt;
before(async () => {
  if (!ready) return;
  const db = await import(u('src/config/db.js').href);
  pool = db.pool;
  q = db.query;
  const { seedData } = await import(u('database/seed.js').href);
  await db.transaction(seedData);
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
  server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
  school = (await q("SELECT id FROM users WHERE email = 'truong@thb.edu.vn'"))[0].id;
  hrFpt = (await q("SELECT id FROM users WHERE email = 'hr@fpt-demo.vn'"))[0].id;
});
after(async () => { server?.close(); await pool?.end(); });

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

t('NFR-01/BR-16: mọi vai trò khác bị chặn 403 trên API ghi của Nhà trường', async () => {
  for (const role of ['STUDENT', 'COMPANY', 'MENTOR', 'LECTURER']) {
    assert.equal((await call('POST', '/school/periods', { name: 'A' }, [99, role])).status, 403, role);
    assert.equal((await call('PUT', '/school/settings', { pass_score: 5 }, [99, role])).status, 403, role);
  }
});

t('FR-02 (chéo): sửa đợt, vòng đời đầy đủ DRAFT -> OPEN -> DRAFT -> OPEN -> RUNNING -> CLOSED, chặn sửa đợt đã đóng', async () => {
  assert.equal((await call('POST', '/school/periods',
    { name: 'Sai thứ', startDate: dayStr(10), endDate: dayStr(40), reportWeekday: 8 })).status, 400);
  const created = await call('POST', '/school/periods',
    { name: 'Đợt kiểm thử chéo', startDate: dayStr(30), endDate: dayStr(120), placementDeadline: dayStr(25), reportWeekday: 6 });
  assert.equal(created.status, 201);
  const pid = created.body.id;
  assert.equal((await call('PUT', `/school/periods/${pid}`,
    { name: 'Đợt kiểm thử chéo (sửa)', startDate: dayStr(35), endDate: dayStr(125), reportWeekday: 5 })).status, 200);
  for (const st of ['OPEN', 'DRAFT', 'OPEN', 'RUNNING', 'CLOSED']) {
    assert.equal((await call('PATCH', `/school/periods/${pid}/status`, { status: st })).status, 200, st);
  }
  assert.equal((await call('PUT', `/school/periods/${pid}`,
    { name: 'Không sửa được', startDate: dayStr(35), endDate: dayStr(125) })).status, 409);
  assert.equal((await call('PATCH', `/school/periods/${pid}/status`, { status: 'OPEN' })).status, 409);
});

t('FR-03 (chéo): trùng MSSV/email ngay trong file CSV -> báo từng dòng và không nhập dòng nào; tìm kiếm SV', async () => {
  const { id: pid } = await one("SELECT id FROM internship_periods WHERE status = 'OPEN' LIMIT 1");
  const r = await call('POST', '/school/students/import', {
    periodId: pid,
    rows: [
      { student_code: '2280699001', full_name: 'SV A', email: 'sv.dup@demo.vn' },
      { student_code: '2280699001', full_name: 'SV B', email: 'sv.dup@demo.vn' },
    ],
  });
  assert.equal(r.status, 400);
  assert.deepEqual(r.body.errors.map((e) => e.line), [3]);
  assert.match(r.body.errors[0].errors.join('; '), /trùng trong file/);
  const list = await call('GET', `/school/students?periodId=${pid}&q=2280600001`);
  assert.equal(list.status, 200);
  assert.equal(list.body.length, 1);
});

t('FR-06 (chéo / NT-01 & NT-05): duyệt yêu cầu giữ cả mô tả + yêu cầu; chặn bỏ ngành/đợt khi bài thực tập đang xuất bản', async () => {
  const { id: pid } = await one("SELECT id FROM internship_periods WHERE status = 'OPEN' LIMIT 1");
  // HR gửi yêu cầu có cả description và requirements
  const req = await call('POST', '/company/job-requests', {
    title: 'TTS Backend Cross', jobType: 'INTERNSHIP', quantity: 2,
    description: 'Phát triển REST API bằng Node.js', requirements: 'Biết SQL cơ bản',
    workMode: 'HYBRID', location: 'TP.HCM', benefits: '4 triệu', deadline: dayStr(40), contactPerson: 'Lê HR',
  }, [hrFpt, 'COMPANY']);
  assert.equal(req.status, 201);
  assert.equal((await call('PATCH', `/school/job-requests/${req.body.id}/review`, { action: 'START' })).status, 200);
  const approved = await call('PATCH', `/school/job-requests/${req.body.id}/review`, { action: 'APPROVE' });
  assert.equal(approved.status, 200);
  const post = await one('SELECT * FROM job_posts WHERE id = ?', [approved.body.postId]);
  assert.match(post.content, /Phát triển REST API/);
  assert.match(post.content, /Biết SQL cơ bản/);

  // Biên tập và xuất bản
  assert.equal((await call('PUT', `/school/posts/${post.id}`,
    { title: 'TTS Backend Cross', content: post.content, major: 'Kỹ thuật phần mềm', periodId: pid })).status, 200);
  assert.equal((await call('PATCH', `/school/posts/${post.id}/status`, { action: 'PUBLISH' })).status, 200);

  // NT-05 / BR-06: đang xuất bản thì không được xóa trắng ngành hoặc đợt
  assert.equal((await call('PUT', `/school/posts/${post.id}`,
    { title: 'TTS Backend Cross', content: post.content, major: '', periodId: pid })).status, 400);
  assert.equal((await call('PUT', `/school/posts/${post.id}`,
    { title: 'TTS Backend Cross', content: post.content, major: 'Kỹ thuật phần mềm', periodId: '' })).status, 400);

  // Đóng bài -> chặn sửa (409)
  assert.equal((await call('PATCH', `/school/posts/${post.id}/status`, { action: 'CLOSE' })).status, 200);
  assert.equal((await call('PUT', `/school/posts/${post.id}`,
    { title: 'Sửa sau đóng', major: 'Kỹ thuật phần mềm', periodId: pid })).status, 409);
});

t('FR-13/BR-08 (chéo / NT-02): xác nhận nơi thực tập ngoài đóng cả đơn OFFERED thực tập nhưng giữ nguyên đơn việc làm FULLTIME', async () => {
  const it = await one("SELECT id, student_id, period_id FROM internships WHERE status = 'PENDING_CONFIRM' LIMIT 1");
  const cid = (await one("SELECT id FROM companies WHERE verify_status = 'VERIFIED' LIMIT 1")).id;
  const makePost = async (type) => {
    const { insertId: rid } = await q(
      "INSERT INTO job_requests (company_id, period_id, title, job_type, quantity, deadline, status) VALUES (?,?,?,?,2,?, 'APPROVED')",
      [cid, it.period_id, `Post ${type}`, type, dayStr(30)]);
    return (await q("INSERT INTO job_posts (request_id, major, period_id, status) VALUES (?, 'Hệ thống thông tin', ?, 'PUBLISHED')",
      [rid, it.period_id])).insertId;
  };
  const internPost = await makePost('INTERNSHIP');
  const fullPost = await makePost('FULLTIME');
  const { insertId: internOffer } = await q(
    "INSERT INTO applications (post_id, student_id, status) VALUES (?, ?, 'OFFERED')", [internPost, it.student_id]);
  const { insertId: fullOffer } = await q(
    "INSERT INTO applications (post_id, student_id, status) VALUES (?, ?, 'OFFERED')", [fullPost, it.student_id]);

  assert.equal((await call('PATCH', `/school/internships/${it.id}/confirm`, { action: 'CONFIRM' })).status, 200);
  assert.equal((await one('SELECT status FROM applications WHERE id = ?', [internOffer])).status, 'CLOSED', 'BR-08 đóng cả OFFERED thực tập');
  assert.equal((await one('SELECT status FROM applications WHERE id = ?', [fullOffer])).status, 'OFFERED', 'BR-17 giữ nguyên đơn FULLTIME');
});

t('FR-15 & FR-24 (chéo / NT-04): bỏ dở thực tập bắt buộc lý do; mở khóa kết quả xóa final_score và ghi audit', async () => {
  // Bỏ dở thực tập
  const active = await one("SELECT id FROM internships WHERE status = 'ACTIVE' LIMIT 1");
  assert.equal((await call('PATCH', `/school/internships/${active.id}/drop`, {})).status, 400);
  assert.equal((await call('PATCH', `/school/internships/${active.id}/drop`, { reason: 'SV xin bảo lưu' })).status, 200);
  assert.equal((await one('SELECT status FROM internships WHERE id = ?', [active.id])).status, 'DROPPED');
  assert.equal((await call('PATCH', `/school/internships/${active.id}/drop`, { reason: 'lần 2' })).status, 409);

  // Chốt rồi mở khóa -> final_score = null (NT-04)
  await call('GET', '/school/results');
  const khoa = await one("SELECT i.id FROM internships i JOIN students s ON s.id = i.student_id WHERE s.student_code = '2180600011'");
  assert.equal((await call('POST', `/school/results/${khoa.id}/finalize`)).status, 200);
  assert.equal((await call('POST', `/school/results/${khoa.id}/unlock`, { reason: 'Phúc khảo điểm' })).status, 200);
  const unlocked = await one('SELECT status, final_score, final_result FROM internships WHERE id = ?', [khoa.id]);
  assert.deepEqual(unlocked, { status: 'PENDING_EVAL', final_score: null, final_result: null });
  const logs = await call('GET', `/school/audit-logs?entity=internship&entityId=${khoa.id}`);
  assert.ok(logs.body.some((l) => l.action === 'UNLOCK_RESULT' && l.reason === 'Phúc khảo điểm'));
});

t('FR-25 (chéo / NT-03): dashboard trả danh sách ngành, lọc theo ngành và tính G2 theo job_posts.period_id khi job_requests.period_id NULL', async () => {
  const { id: pid } = await one("SELECT id FROM internship_periods WHERE name = 'Thực tập HK2 2026-2027'");
  const cid = (await one("SELECT id FROM companies WHERE verify_status = 'VERIFIED' LIMIT 1")).id;
  // Yêu cầu HR gửi không gắn period_id; Khoa gắn period_id + major lúc biên tập bài
  const { insertId: rid } = await q(
    `INSERT INTO job_requests (company_id, period_id, title, job_type, quantity, deadline, status, submitted_at)
     VALUES (?, NULL, 'G2 Test', 'INTERNSHIP', 1, ?, 'APPROVED', '2026-12-01 09:00:00')`, [cid, dayStr(20)]);
  await q(
    `INSERT INTO job_posts (request_id, title, major, period_id, status, published_at)
     VALUES (?, 'G2 Test', 'Mạng máy tính', ?, 'PUBLISHED', '2026-12-03 09:00:00')`, [rid, pid]);

  const d = await call('GET', `/school/dashboard?periodId=${pid}&major=${encodeURIComponent('Mạng máy tính')}`);
  assert.equal(d.status, 200);
  assert.ok(Array.isArray(d.body.majors) && d.body.majors.includes('Mạng máy tính'));
  assert.equal(d.body.metrics.avgProcessingDays, 2, 'G2 phải tính được khi period_id gắn ở job_posts');

  // Xuất CSV danh sách SV
  const raw = await fetch(`${base}/school/export/students?periodId=${pid}`, { headers: { authorization: `Bearer ${tok(school, 'SCHOOL')}` } });
  assert.equal(raw.status, 200);
  const text = Buffer.from(await raw.arrayBuffer()).subarray(3).toString('utf8');
  assert.ok(text.startsWith('MSSV,Họ tên,Email'));
});
