import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';

await import('dotenv/config');
process.env.DB_NAME = (process.env.DB_NAME || 'thb_careers') + '_student_test';
const { env } = await import('../src/config/env.js');
let ready = true;
try {
  const { database, ...config } = env.db;
  const connection = await mysql.createConnection({ ...config, multipleStatements: true });
  try {
    const schema = await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8');
    await connection.query(schema.replaceAll('thb_careers', database));
  } finally {
    await connection.end();
  }
} catch (error) {
  if (!['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ER_ACCESS_DENIED_ERROR'].includes(error.code)) throw error;
  ready = false;
  console.warn('Bỏ qua test Sinh viên – MySQL không khả dụng:', error.code);
}

const scenario = (title, run) => test(title, { skip: !ready && 'không có MySQL' }, run);
let base, server, pool, query, cvDirectory, period, student, other, company, secondCompany, lecturer;
const one = async (sql, parameters) => (await query(sql, parameters))[0];

before(async () => {
  if (!ready) return;
  cvDirectory = await mkdtemp(join(tmpdir(), 'thb-student-test-'));
  process.env.STUDENT_CV_DIR = cvDirectory;
  const db = await import('../src/config/db.js');
  ({ pool, query } = db);
  const { seedData } = await import('../database/seed.js');
  await db.transaction(seedData);
  student = await one(`SELECT s.id, s.user_id, s.period_id FROM students s
    JOIN users u ON s.user_id = u.id WHERE u.email = 'sv.binh@thb.edu.vn'`);
  other = await one(`SELECT s.id, s.user_id FROM students s
    JOIN users u ON s.user_id = u.id WHERE u.email = 'sv.cuong@thb.edu.vn'`);
  company = await one("SELECT id, company_id FROM users WHERE email = 'hr@fpt-demo.vn'");
  secondCompany = await one("SELECT id FROM users WHERE role = 'COMPANY' AND id <> ? LIMIT 1", [company.id]);
  lecturer = await one('SELECT id FROM lecturers ORDER BY id LIMIT 1');
  period = student.period_id;
  await query(`UPDATE internship_periods SET status = 'OPEN',
    start_date = CURRENT_DATE() - INTERVAL 14 DAY, end_date = CURRENT_DATE() + INTERVAL 30 DAY,
    wish_deadline = CURRENT_DATE() + INTERVAL 7 DAY, report_weekday = 7 WHERE id = ?`, [period]);
  const app = (await import('../src/app.js')).default;
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = 'http://127.0.0.1:' + server.address().port + '/api/student';
});

after(async () => {
  server?.close();
  await pool?.end();
  if (cvDirectory) await rm(cvDirectory, { recursive: true });
});

function call(method, path, body, identity = [student.user_id, 'STUDENT']) {
  const headers = {};
  if (identity) headers.authorization = 'Bearer ' + jwt.sign({ id: identity[0], role: identity[1] }, env.jwt.secret);
  if (body !== undefined) {
    headers['content-type'] = Buffer.isBuffer(body) ? 'application/pdf' : 'application/json';
  }
  return fetch(base + path, {
    method, headers, body: body === undefined || Buffer.isBuffer(body) ? body : JSON.stringify(body),
  });
}

async function post(title, { type = 'INTERNSHIP', major = null, status = 'PUBLISHED', deadline = null } = {}) {
  const request = await query(
    `INSERT INTO job_requests (company_id, period_id, title, job_type, deadline, status, quantity)
     VALUES (?,?,?,?,?, 'APPROVED', 3)`, [company.company_id, period, title, type, deadline]);
  return (await query(
    'INSERT INTO job_posts (request_id, title, major, period_id, status) VALUES (?,?,?,?,?)',
    [request.insertId, title, major, period, status])).insertId;
}

async function application(postId, studentId, status) {
  return (await query('INSERT INTO applications (post_id,student_id,status) VALUES (?,?,?)',
    [postId, studentId, status])).insertId;
}

scenario('FR-07 / BR-16 / NFR-02: PDF của SV, link ký, HR chỉ mở CV của đơn thuộc DN mình', async () => {
  assert.equal((await call('GET', '/profile', undefined, null)).status, 401);
  assert.equal((await call('GET', '/profile', undefined, [company.id, 'COMPANY'])).status, 403);
  assert.equal((await call('PUT', '/profile/cv', Buffer.from('invalid'))).status, 400);
  assert.equal((await call('PUT', '/profile/cv', Buffer.alloc(5 * 1024 * 1024 + 1))).status, 413);
  const pdf = Buffer.from('%PDF-1.4\n%%EOF\n');
  assert.equal((await call('PUT', '/profile/cv', pdf)).status, 201);
  assert.equal((await call('PUT', '/profile', { phone: '0900000000', skills: 'React' })).status, 200);
  const profile = await (await call('GET', '/profile')).json();
  assert.equal(profile.has_cv, true);
  assert.equal(profile.cv_url, undefined);
  const linkResponse = await call('GET', '/profile/cv-link');
  assert.equal(linkResponse.status, 200);
  const { path } = await linkResponse.json();
  const signed = jwt.decode(path.split('/').at(-1));
  assert.equal(signed.exp - signed.iat, 900);
  assert.equal((await call('GET', '/cv/download/invalid', undefined, null)).status, 403);
  const downloaded = await call('GET', path.replace('/student', ''), undefined, null);
  assert.equal(downloaded.status, 200);
  assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()), pdf);

  const postId = await post('CV test');
  const applied = await call('POST', '/applications', { postId });
  assert.equal(applied.status, 201, await applied.clone().text());
  const { id } = await applied.json();
  assert.equal((await call('GET', '/applications/' + id + '/cv-link', undefined, [company.id, 'COMPANY'])).status, 200);
  assert.equal((await call('GET', '/applications/' + id + '/cv-link', undefined, [secondCompany.id, 'COMPANY'])).status, 403);
  await query('DELETE FROM applications WHERE id = ?', [id]);
});

scenario('FR-08/09 / BR-05/06/07: bài sai đối tượng, quá hạn, nộp trùng và rút đơn', async () => {
  const visible = await post('Scope demo eligible');
  const wrong = await post('Scope demo wrong major', { major: 'Ngành khác' });
  const expired = await post('Scope demo expired', { deadline: '2000-01-01' });
  const draft = await post('Scope demo draft', { status: 'DRAFT' });
  const fullTime = await post('Scope demo fulltime', { type: 'FULLTIME' });
  await query('UPDATE students SET is_final_year = 0 WHERE id = ?', [student.id]);
  const list = await call('GET', '/posts?q=Scope%20demo');
  assert.equal(list.status, 200, await list.clone().text());
  assert.deepEqual((await list.json()).map((item) => item.id), [visible]);
  for (const postId of [wrong, expired, draft, fullTime]) {
    assert.equal((await call('POST', '/applications', { postId })).status, 409);
  }
  const applied = await call('POST', '/applications', { postId: visible });
  assert.equal(applied.status, 201, await applied.clone().text());
  const { id } = await applied.json();
  assert.equal((await call('POST', '/applications', { postId: visible })).status, 409);
  await query("UPDATE applications SET status = 'INTERVIEW' WHERE id = ?", [id]);
  await query("INSERT INTO interviews (application_id,scheduled_at,mode,location) VALUES (?,NOW(),'ONLINE','Demo')", [id]);
  const listApplications = await call('GET', '/applications');
  assert.equal(listApplications.status, 200, await listApplications.clone().text());
  assert.equal((await listApplications.json()).find((item) => item.id === id).interview_location, 'Demo');
  assert.equal((await call('PATCH', '/applications/' + id + '/withdraw', undefined, [other.user_id, 'STUDENT'])).status, 403);
  assert.equal((await call('PATCH', '/applications/' + id + '/withdraw')).status, 200);
  assert.equal((await call('PATCH', '/applications/' + id + '/withdraw')).status, 409);
});

scenario('BR-07: đạt mức đơn theo cấu hình thì chặn nộp', async () => {
  const settings = await one("SELECT value FROM settings WHERE `key` = 'max_open_applications'");
  await query("UPDATE settings SET value = '0' WHERE `key` = 'max_open_applications'");
  try {
    assert.equal((await call('POST', '/applications', { postId: await post('Quota') })).status, 409);
  } finally {
    await query("UPDATE settings SET value = ? WHERE `key` = 'max_open_applications'", [settings.value]);
  }
});

scenario('FR-12 / BR-08: hai offer xác nhận đồng thời chỉ tạo một hồ sơ', async () => {
  await query('DELETE FROM internships WHERE student_id = ? AND period_id = ?', [student.id, period]);
  const a = await application(await post('Offer A'), student.id, 'OFFERED');
  const b = await application(await post('Offer B'), student.id, 'OFFERED');
  const result = await Promise.all([a, b].map((id) => call('PATCH', '/applications/' + id + '/accept')));
  assert.deepEqual(result.map((response) => response.status).sort(), [200, 409],
    (await Promise.all(result.map((response) => response.text()))).join(' · '));
  const { total } = await one('SELECT COUNT(*) total FROM internships WHERE student_id = ? AND period_id = ?', [student.id, period]);
  assert.equal(total, 1);
  const apps = await (await call('GET', '/applications')).json();
  assert.equal(apps.filter((item) => [a, b].includes(item.id) && item.auto_closed === 1).length, 1);
});

scenario('FR-26 / BR-05 / BR-17: suất việc làm cuối đóng offer còn lại và không tạo thực tập', async () => {
  const postId = await post('Việc làm một suất', { type: 'FULLTIME' });
  await query('UPDATE job_requests jr JOIN job_posts jp ON jp.request_id = jr.id SET jr.quantity = 1 WHERE jp.id = ?', [postId]);
  await query('UPDATE students SET is_final_year = 1 WHERE id IN (?,?)', [student.id, other.id]);
  const countInternships = () => one('SELECT COUNT(*) total FROM internships WHERE student_id IN (?,?)', [student.id, other.id]);
  const before = await countInternships();
  const first = await application(postId, student.id, 'OFFERED');
  const second = await application(postId, other.id, 'OFFERED');
  const identities = [[student.user_id, 'STUDENT'], [other.user_id, 'STUDENT']];
  const responses = await Promise.all([first, second].map((id, index) =>
    call('PATCH', '/applications/' + id + '/accept', undefined, identities[index])));
  assert.deepEqual(responses.map((response) => response.status).sort(), [200, 409]);
  const winner = responses.findIndex((response) => response.status === 200);
  const loser = 1 - winner;
  const ids = [first, second];
  assert.equal((await responses[winner].json()).message, 'Đã xác nhận nhận việc');
  const winnerApps = await (await call('GET', '/applications', undefined, identities[winner])).json();
  const loserApps = await (await call('GET', '/applications', undefined, identities[loser])).json();
  assert.equal(winnerApps.find((item) => item.id === ids[winner]).status, 'ACCEPTED');
  const closed = loserApps.find((item) => item.id === ids[loser]);
  assert.equal(closed.auto_closed, 1);
  assert.equal(closed.status, 'WITHDRAWN');
  assert.equal((await one('SELECT status FROM job_posts WHERE id = ?', [postId])).status, 'CLOSED');
  assert.deepEqual(await countInternships(), before);
});

scenario('FR-13 / BR-19: lưu giấy tiếp nhận và trạng thái chờ', async () => {
  const payload = { companyName: 'Công ty Demo', proofUrl: 'https://example.test/giay.pdf', startDate: '2026-12-20', endDate: '2027-02-05' };
  await query('DELETE FROM internships WHERE student_id = ? AND period_id = ?', [other.id, period]);
  const who = [other.user_id, 'STUDENT'];
  assert.equal((await call('POST', '/internships/external', { ...payload, startDate: '2026-02-31' }, who)).status, 400);
  const response = await call('POST', '/internships/external', payload, who);
  assert.equal(response.status, 201, await response.text());
  const saved = await one('SELECT status, external_proof_url FROM internships WHERE student_id = ? AND period_id = ?', [other.id, period]);
  assert.deepEqual(saved, { status: 'PENDING_CONFIRM', external_proof_url: payload.proofUrl });
  assert.equal((await call('POST', '/internships/external', payload, who)).status, 409);
});

scenario('FR-14 / BR-10/11: nguyện vọng đúng hạn, duy nhất và GVHD còn chỗ', async () => {
  await query('DELETE FROM lecturer_wishes WHERE student_id = ?', [student.id]);
  let response = await call('GET', '/lecturer-wishes');
  assert.equal(response.status, 200, await response.clone().text());
  assert.equal((await response.json()).editable, true);
  assert.equal((await call('PUT', '/lecturer-wishes', { lecturerIds: [lecturer.id, lecturer.id] })).status, 400);
  assert.equal((await call('PUT', '/lecturer-wishes', { lecturerIds: [999999] })).status, 409);
  response = await call('PUT', '/lecturer-wishes', { lecturerIds: [lecturer.id] });
  assert.equal(response.status, 200, await response.text());
  await query('UPDATE internship_periods SET wish_deadline = CURRENT_DATE() - INTERVAL 1 DAY WHERE id = ?', [period]);
  assert.equal((await call('PUT', '/lecturer-wishes', { lecturerIds: [] })).status, 409);
});

scenario('FR-17 / BR-12: báo cáo trễ, chặn nộp trùng và ẩn điểm trước khi chốt', async () => {
  const show = await call('GET', '/weekly-reports');
  assert.equal(show.status, 200, await show.clone().text());
  assert.equal((await show.json()).canSubmit, true);
  const report = { weekNo: 1, content: 'Hoàn thành việc demo' };
  const submitted = await call('POST', '/weekly-reports', report);
  assert.equal(submitted.status, 201, await submitted.text());
  assert.equal((await call('POST', '/weekly-reports', report)).status, 409);
  assert.equal((await call('POST', '/weekly-reports', { ...report, weekNo: 100 })).status, 409);
  const reports = await (await call('GET', '/weekly-reports')).json();
  assert.equal(reports.reports.find((item) => item.week_no === 1).is_late, 1);
  await query("UPDATE internships SET final_score = 8, final_result = 'PASS' WHERE student_id = ? AND period_id = ?", [student.id, period]);
  const active = await (await call('GET', '/internships')).json();
  assert.equal(active.find((item) => item.period_id === period && item.status === 'ACTIVE').final_score, null);
  await query("UPDATE internships SET status = 'FINALIZED' WHERE student_id = ? AND period_id = ?", [student.id, period]);
  const finalized = await (await call('GET', '/internships')).json();
  assert.equal(Number(finalized.find((item) => item.status === 'FINALIZED').final_score), 8);
});
