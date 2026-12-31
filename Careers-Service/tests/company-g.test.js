// Test phần G (Doanh nghiệp, mentor, GVHD) trên MySQL thật, dùng DB riêng "<DB_NAME>_company_test".
// Máy không có MySQL thì tự bỏ qua. Chạy: npm test
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';
import { weekStatus } from '../src/modules/lecturer/lecturer.week.js';

await import('dotenv/config');
process.env.DB_NAME = `${process.env.DB_NAME || 'thb_careers'}_company_test`;
const { env } = await import('../src/config/env.js');
const sqlFile = async (p) => (await readFile(new URL(`../database/${p}`, import.meta.url), 'utf8')).replaceAll('thb_careers', env.db.database);
let ready = true;
try {
  const { database, ...config } = env.db;
  const c = await mysql.createConnection({ ...config, multipleStatements: true });
  try {
    await c.query(await sqlFile('schema.sql'));
    // CSDL cũ chưa có cột mới -> migration 002 thêm lại; chạy 2 lần vẫn an toàn
    await c.query(`ALTER TABLE job_requests DROP COLUMN description, DROP COLUMN work_mode, DROP COLUMN contact_person;
      ALTER TABLE weekly_reports DROP COLUMN needs_revision; ALTER TABLE evaluations DROP COLUMN criteria`);
    await c.query(await sqlFile('migrations/002_company_lecturer_fields.sql'));
    await c.query(await sqlFile('migrations/002_company_lecturer_fields.sql'));
  } finally { await c.end(); }
} catch (e) {
  if (!['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ER_ACCESS_DENIED_ERROR'].includes(e.code)) throw e;
  ready = false;
  console.warn('Bỏ qua test phần G – MySQL không khả dụng:', e.code);
}
const scenario = (title, run) => test(title, { skip: !ready && 'không có MySQL' }, run);

let server, base, pool, query;
const U = {}; // email -> [id, role]
const one = async (sql, p) => (await query(sql, p))[0];
before(async () => {
  if (!ready) return;
  const db = await import('../src/config/db.js');
  ({ pool, query } = db);
  await db.transaction((await import('../database/seed.js')).seedData);
  for (const u of await query('SELECT id, email, role FROM users')) U[u.email.split('@')[0] + '@' + u.email.split('@')[1].split('-')[0]] = [u.id, u.role];
  server = (await import('../src/app.js')).default.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => { server?.close(); await pool?.end(); });

async function call(method, path, user, body) {
  const headers = { 'content-type': 'application/json' };
  if (user) headers.authorization = `Bearer ${jwt.sign({ id: user[0], role: user[1] }, env.jwt.secret)}`;
  const r = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
}
const hr = () => U['hr@fpt'], hrBeta = () => U['hr@beta'], hrXyz = () => U['hr@xyz'], mentor = () => U['mentor@fpt'];
const gvAn = () => U['gv.an@thb.edu.vn'], school = () => U['truong@thb.edu.vn'];
const interOf = (email) => one(`SELECT i.id, i.status FROM internships i JOIN students s ON s.id = i.student_id
  JOIN users u ON u.id = s.user_id WHERE u.email = ?`, [email]);
const full = { title: 'TTS Go', jobType: 'INTERNSHIP', quantity: 2, description: 'Viết API', workMode: 'HYBRID',
  requirements: 'Biết Go', benefits: 'Thỏa thuận', location: 'HCM', deadline: '2099-01-01', contactPerson: 'Lê HR' };

scenario('FR-05: lưu nháp thiếu trường được, gửi thì phải đủ (BR-03)', async () => {
  const draft = await call('POST', '/company/job-requests', hr(), { title: 'Nháp', draft: true });
  assert.equal(draft.status, 201);
  const path = `/company/job-requests/${draft.body.id}`;
  assert.equal((await one('SELECT status FROM job_requests WHERE id = ?', [draft.body.id])).status, 'DRAFT');
  assert.ok(!(await call('GET', '/school/job-requests', school())).body.some((r) => r.id === draft.body.id), 'trường chưa thấy nháp');
  const bad = await call('PUT', path, hr(), { title: 'Nháp' });
  assert.equal(bad.status, 400);
  for (const f of ['mô tả', 'hình thức', 'người liên hệ']) assert.match(bad.body.message, new RegExp(f));
  assert.equal((await call('PUT', path, null, full)).status, 401);
  assert.equal((await call('PUT', path, mentor(), full)).status, 403);
  assert.equal((await call('PUT', path, hrBeta(), full)).status, 403, 'BR-16');
  assert.equal((await call('PUT', '/company/job-requests/99999', hr(), full)).status, 404);
  assert.equal((await call('PUT', path, hr(), full)).status, 200);
  const row = await one('SELECT * FROM job_requests WHERE id = ?', [draft.body.id]);
  assert.deepEqual([row.status, row.description, row.work_mode, row.contact_person], ['SUBMITTED', 'Viết API', 'HYBRID', 'Lê HR']);
  assert.equal((await call('PUT', path, hr(), full)).status, 409, 'đã gửi thì không sửa');

  // Trường yêu cầu bổ sung -> HR lưu -> gửi lại
  const review = (action, note) => call('PATCH', `/school/job-requests/${draft.body.id}/review`, school(), { action, note });
  await review('START'); assert.equal((await review('NEED_INFO', 'Ghi rõ phụ cấp')).status, 200);
  assert.equal((await call('PUT', path, hr(), { ...full, benefits: '3 triệu', draft: true })).status, 200);
  assert.equal((await one('SELECT status FROM job_requests WHERE id = ?', [draft.body.id])).status, 'NEED_INFO');
  assert.equal((await call('PUT', path, hr(), { ...full, benefits: '3 triệu' })).status, 200);
  assert.equal((await one('SELECT status FROM job_requests WHERE id = ?', [draft.body.id])).status, 'SUBMITTED');
  assert.ok(await one("SELECT 1 x FROM audit_logs WHERE entity = 'job_request' AND entity_id = ? AND from_status = 'NEED_INFO' AND to_status = 'SUBMITTED'", [draft.body.id]));
});

scenario('FR-04: DN cần bổ sung sửa hồ sơ rồi gửi lại; BR-01 chưa xác minh chỉ lưu nháp', async () => {
  assert.equal((await call('POST', '/company/job-requests', hrXyz(), full)).status, 403);
  assert.equal((await call('POST', '/company/job-requests', hrXyz(), { ...full, draft: true })).status, 201);
  assert.equal((await call('PUT', '/company/profile', hrXyz(), { name: 'XYZ', taxCode: '0399999999' })).status, 200);
  assert.equal((await call('POST', '/company/profile/resubmit', hrXyz())).status, 200);
  const p = (await call('GET', '/company/profile', hrXyz())).body;
  assert.deepEqual([p.verify_status, p.tax_code], ['PENDING', '0399999999']);
  assert.equal((await call('POST', '/company/profile/resubmit', hrXyz())).status, 409);
  assert.equal((await call('POST', '/company/profile/resubmit', mentor())).status, 403);
  await call('PUT', '/company/profile', hr(), { name: 'Demo', taxCode: '1' });
  assert.equal((await call('GET', '/company/profile', hr())).body.tax_code, '0312345678', 'đã xác minh thì giữ MST');
});

scenario('FR-18: mentor yêu cầu bổ sung rồi xác nhận (BR-13)', async () => {
  const it = await interOf('sv.cuong@thb.edu.vn');
  const { insertId: id } = await query("INSERT INTO weekly_reports (internship_id, week_no, content) VALUES (?, 1, 'x')", [it.id]);
  const other = await one('SELECT id FROM weekly_reports WHERE internship_id <> ? LIMIT 1', [it.id]);
  const ask = (rid, body, user = mentor()) => call('PATCH', `/company/mentor/reports/${rid}/request-revision`, user, body);
  assert.equal((await ask(id, { note: ' ' })).status, 400);
  assert.equal((await ask(other.id, { note: 'a' })).status, 403);
  assert.equal((await ask(id, { note: 'a' }, null)).status, 401);
  assert.equal((await ask(id, { note: 'Thêm kết quả' })).status, 200);
  assert.deepEqual({ ...(await one('SELECT needs_revision n, mentor_note m FROM weekly_reports WHERE id = ?', [id])) }, { n: 1, m: 'Thêm kết quả' });
  assert.equal((await call('PATCH', `/company/mentor/reports/${id}/confirm`, mentor(), {})).status, 200);
  assert.equal((await one('SELECT needs_revision n FROM weekly_reports WHERE id = ?', [id])).n, 0);
  assert.equal((await ask(id, { note: 'a' })).status, 409);
});

scenario('FR-22, FR-23, BR-14, BR-15: Chờ đánh giá vẫn nộp phiếu / chấm được; đã chốt thì khóa', async () => {
  const it = await interOf('sv.my@thb.edu.vn');
  await query("DELETE FROM evaluations WHERE internship_id = ? AND type = 'COMPANY'", [it.id]);
  await query("UPDATE internships SET status = 'PENDING_EVAL' WHERE id = ?", [it.id]);
  const scores = Object.fromEntries((await call('GET', '/company/evaluation-criteria', hrBeta())).body.map((c, i) => [c.key, i === 0 ? 6 : 8]));
  const r = await call('POST', `/company/interns/${it.id}/evaluation`, hrBeta(), { scores, comment: 'Tốt' });
  assert.equal(r.status, 201, r.body.message);
  assert.equal(r.body.score, 7.6);
  const row = (await call('GET', '/company/interns', hrBeta())).body.find((x) => x.id === it.id);
  assert.equal(row.company_criteria.length, 5);
  const grade = () => call('POST', `/lecturer/internships/${it.id}/grade`, gvAn(), { score: 9 });
  assert.equal((await grade()).status, 200);
  const mine = async () => (await call('GET', '/lecturer/students', gvAn())).body.find((x) => x.internship_id === it.id);
  assert.equal((await mine()).total_score, 8.3);
  assert.equal((await call('POST', `/school/results/${it.id}/finalize`, school())).status, 200);
  assert.equal((await grade()).status, 409);
  assert.equal(Number((await mine()).final_score), 8.3);
});

scenario('NFR-06: HR đổi trạng thái đơn được ghi nhật ký', async () => {
  const a = await one("SELECT a.id FROM applications a WHERE a.status = 'SUBMITTED' LIMIT 1");
  assert.equal((await call('PATCH', `/company/applications/${a.id}/status`, hr(), { status: 'REVIEWING' })).status, 200);
  const log = await one("SELECT * FROM audit_logs WHERE entity = 'applications' AND entity_id = ?", [a.id]);
  assert.deepEqual([log.actor_id, log.from_status, log.to_status], [hr()[0], 'SUBMITTED', 'REVIEWING']);
});

scenario('FR-26/BR-17 & FR-11 & FR-04: applicants/interviews trả job_type; PV cũ đã OFFERED không chặn lịch mới; kiểm tra độ dài hồ sơ', async () => {
  // FR-04: kiểm tra độ dài name/address/website -> 400 thay vì 500
  assert.equal((await call('PUT', '/company/profile', hr(), { name: 'a'.repeat(201) })).status, 400);
  assert.equal((await call('PUT', '/company/profile', hr(), { name: 'Demo', address: 'a'.repeat(256) })).status, 400);
  assert.equal((await call('PUT', '/company/profile', hr(), { name: 'Demo', website: 'https://' + 'a'.repeat(150) })).status, 400);

  // FR-26: tạo bài FULLTIME + ứng viên, kiểm tra applicants & interviews trả job_type
  const cid = (await one('SELECT company_id FROM users WHERE id = ?', [hr()[0]])).company_id;
  const { insertId: rid } = await query(
    `INSERT INTO job_requests (company_id, title, job_type, quantity, deadline, status)
     VALUES (?, 'Dev Fulltime', 'FULLTIME', 2, '2099-01-01', 'APPROVED')`, [cid]);
  const { insertId: pid } = await query(
    "INSERT INTO job_posts (request_id, title, status) VALUES (?, 'Lập trình viên Fulltime', 'PUBLISHED')", [rid]);
  const sv = await one("SELECT id FROM students WHERE student_code = '2280600001'");
  const { insertId: app1 } = await query("INSERT INTO applications (post_id, student_id, status) VALUES (?, ?, 'REVIEWING')", [pid, sv.id]);
  const slot = '2098-06-15T09:00';
  assert.equal((await call('POST', `/company/applications/${app1}/interviews`, hr(), { scheduledAt: slot, mode: 'ONLINE' })).status, 201);
  const apps = (await call('GET', '/company/applicants', hr())).body;
  const foundApp = apps.find((x) => x.id === app1);
  assert.equal(foundApp.job_type, 'FULLTIME');
  assert.equal(foundApp.title, 'Lập trình viên Fulltime');
  const ivs = (await call('GET', '/company/interviews', hr())).body;
  assert.equal(ivs.find((x) => x.application_id === app1).job_type, 'FULLTIME');

  // FR-11: đơn 1 đã chuyển OFFERED -> lịch PV cũ không chặn đặt lịch cùng giờ cho đơn khác của cùng SV
  assert.equal((await call('PATCH', `/company/applications/${app1}/status`, hr(), { status: 'OFFERED' })).status, 200);
  const appOther = await one("SELECT id FROM applications WHERE student_id = ? AND id <> ? AND status = 'REVIEWING' LIMIT 1", [sv.id, app1]);
  assert.equal((await call('POST', `/company/applications/${appOther.id}/interviews`, hr(), { scheduledAt: slot, mode: 'OFFLINE' })).status, 201);
});

scenario('Kiểm thử giai đoạn I: dữ liệu biên trả 400 rõ ràng, không 500 hay lưu sai', async () => {
  const long = 'a'.repeat(5001);
  const bad = async (method, path, user, body, label) => {
    const r = await call(method, path, user, body);
    assert.equal(r.status, 400, `${label}: ${r.status} ${r.body.message}`);
  };
  // FR-05
  for (const over of [{ quantity: 1e10 }, { deadline: '2099-02-30' }, { description: long }, { requirements: long },
    { benefits: long }, { description: { a: 1 } }, { periodId: 999999 }]) {
    await bad('POST', '/company/job-requests', hr(), { ...full, ...over }, Object.keys(over)[0]);
  }
  await bad('PUT', '/company/profile', hr(), { name: 'Demo', description: long }, 'giới thiệu'); // FR-04
  // FR-11
  const app = await one("SELECT a.id FROM applications a WHERE a.status IN ('REVIEWING','INTERVIEW') LIMIT 1");
  for (const over of [{ scheduledAt: '+099999-01-01T00:00:00Z' }, { location: { a: 1 } }, { note: 'a'.repeat(256) }]) {
    await bad('POST', `/company/applications/${app.id}/interviews`, hr(), { scheduledAt: '2097-01-01T09:00', ...over }, Object.keys(over)[0]);
  }
  // BR-20: mật khẩu mentor cùng mức với đăng ký và đặt lại mật khẩu
  for (const password of ['1234567', 'a'.repeat(73)]) {
    await bad('POST', '/company/mentors', hr(), { email: 'm.moi@fpt-demo.vn', fullName: 'Mentor Mới', password }, 'mật khẩu');
  }
  // FR-22, FR-23: [] và true từng bị lưu thành 0 và 1 điểm
  const it = await interOf('sv.lan@thb.edu.vn');
  const before = await one("SELECT score, comment FROM evaluations WHERE internship_id = ? AND type = 'LECTURER'", [it.id]);
  for (const score of [[], true, '', ' ', null, 10.5, -1, 'x']) {
    await bad('POST', `/lecturer/internships/${it.id}/grade`, gvAn(), { score }, `điểm ${JSON.stringify(score)}`);
  }
  await bad('POST', `/lecturer/internships/${it.id}/grade`, gvAn(), { score: 8, comment: long }, 'nhận xét');
  await bad('POST', `/lecturer/internships/${it.id}/grade`, gvAn(), { score: 8, comment: { a: 1 } }, 'nhận xét');
  assert.deepEqual(await one("SELECT score, comment FROM evaluations WHERE internship_id = ? AND type = 'LECTURER'", [it.id]), before);
  const scores = Object.fromEntries((await call('GET', '/company/evaluation-criteria', hr())).body.map((c) => [c.key, []]));
  await bad('POST', `/company/interns/${it.id}/evaluation`, hrBeta(), { scores, comment: 'x' }, 'phiếu');
  const wr = await one('SELECT id FROM weekly_reports WHERE internship_id = ? LIMIT 1', [it.id]);
  await bad('PATCH', `/lecturer/reports/${wr.id}/comment`, gvAn(), { comment: long }, 'nhận xét tuần'); // FR-19
});

scenario('FR-16: thực tập chưa có ngày riêng thì HR và mentor thấy thời gian của đợt', async () => {
  const it = await interOf('sv.cuong@thb.edu.vn');
  const p = await one('SELECT p.start_date s, p.end_date e, i.start_date own FROM internships i JOIN internship_periods p ON p.id = i.period_id WHERE i.id = ?', [it.id]);
  assert.equal(p.own, null);
  for (const [path, user] of [['/company/interns', hr()], ['/company/mentor/interns', mentor()]]) {
    const row = (await call('GET', path, user)).body.find((x) => x.id === it.id);
    assert.deepEqual([row.start_date, row.end_date], [p.s, p.e]);
  }
});

test('US-06: tình trạng tuần này – Đã nộp, Trễ, Chưa đến hạn', () => {
  // Bắt đầu Thứ 2 07/09/2026, hạn nộp Chủ nhật
  const at = (today, submittedWeeks) => weekStatus({ startDate: '2026-09-07', endDate: '2026-12-05', weekday: 7, today, submittedWeeks });
  assert.equal(at('2026-09-01', []).status, null);
  assert.equal(at('2026-09-13', []).status, 'NOT_DUE', 'đúng ngày hạn thì chưa trễ');
  assert.equal(at('2026-09-13', [1]).status, 'SUBMITTED');
  assert.deepEqual(at('2026-09-14', []), { status: 'LATE', missingWeeks: [1] });
  assert.equal(at('2026-09-14', [1]).status, 'NOT_DUE');
  assert.deepEqual(at('2026-12-06', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]), { status: 'LATE', missingWeeks: [13] }, 'tuần cuối hạn là ngày kết thúc');
});
