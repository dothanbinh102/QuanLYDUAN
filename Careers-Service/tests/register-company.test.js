// Test đăng ký doanh nghiệp (FR-04, BR-01, BR-20) trên MySQL thật, dùng DB riêng "<DB_NAME>_register_test".
// Máy không có MySQL thì tự bỏ qua. Chạy: npm test
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';

await import('dotenv/config');
process.env.DB_NAME = `${process.env.DB_NAME || 'thb_careers'}_register_test`;
const { env } = await import('../src/config/env.js');
let ready = true;
try {
  const { database, ...config } = env.db;
  const c = await mysql.createConnection({ ...config, multipleStatements: true });
  const schema = await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8');
  try { await c.query(schema.replaceAll('thb_careers', database)); } finally { await c.end(); }
} catch (e) {
  if (!['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ER_ACCESS_DENIED_ERROR'].includes(e.code)) throw e;
  ready = false;
  console.warn('Bỏ qua test đăng ký DN – MySQL không khả dụng:', e.code);
}
const scenario = (title, run) => test(title, { skip: !ready && 'không có MySQL' }, run);

let server, base, pool, query, school;
const one = async (sql, p) => (await query(sql, p))[0];
before(async () => {
  if (!ready) return;
  const db = await import('../src/config/db.js');
  ({ pool, query } = db);
  await db.transaction((await import('../database/seed.js')).seedData);
  school = await one("SELECT id FROM users WHERE role = 'SCHOOL' LIMIT 1");
  server = (await import('../src/app.js')).default.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => { server?.close(); await pool?.end(); });

async function call(method, path, body, token) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const r = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
}
const valid = {
  email: 'HR@moi-demo.vn', password: 'mat-khau-thu', fullName: 'Lê Thử', companyName: 'Công ty Mới (demo)',
  taxCode: '0311119999', address: 'TP.HCM', website: 'https://moi-demo.vn',
};
const register = (over) => call('POST', '/auth/register-company', { ...valid, ...over });
const login = () => call('POST', '/auth/login', { email: valid.email, password: valid.password });

scenario('FR-04 / BR-20: HR đăng ký xong chưa đăng nhập được, nhà trường xác minh thì đăng nhập được', async () => {
  assert.equal((await register()).status, 201);
  const co = await one(
    `SELECT c.*, u.id uid, u.email, u.is_active, u.company_id FROM companies c JOIN users u ON u.id = c.owner_user_id
     WHERE c.tax_code = ?`, [valid.taxCode]);
  assert.deepEqual([co.verify_status, co.is_active, co.company_id, co.website, co.email],
    ['PENDING', 0, co.id, valid.website, 'hr@moi-demo.vn']);
  assert.ok(await one("SELECT 1 x FROM audit_logs WHERE action = 'COMPANY_REGISTER' AND entity_id = ? AND actor_id = ?", [co.id, co.uid]));
  assert.equal((await login()).status, 403);

  const path = `/school/companies/${co.id}/verify`;
  assert.equal((await call('PATCH', path, { action: 'VERIFY' })).status, 401);
  const token = jwt.sign({ id: school.id, role: 'SCHOOL' }, env.jwt.secret);
  assert.equal((await call('PATCH', path, { action: 'VERIFY' }, token)).status, 200);
  const session = await login();
  assert.equal(session.status, 200);
  const profile = await call('GET', '/company/profile', undefined, session.body.token);
  assert.deepEqual([profile.status, profile.body.id, profile.body.verify_status], [200, co.id, 'VERIFIED']);
});

scenario('FR-04 / BR-20: nhà trường yêu cầu bổ sung thì HR đăng nhập, sửa và gửi lại được, chưa gửi được yêu cầu (BR-01)', async () => {
  const account = { email: 'hr@bosung-demo.vn', taxCode: '0311114444', companyName: 'Công ty Bổ Sung (demo)' };
  assert.equal((await register(account)).status, 201);
  const co = await one('SELECT id FROM companies WHERE tax_code = ?', [account.taxCode]);
  const signIn = () => call('POST', '/auth/login', { email: account.email, password: valid.password });
  assert.equal((await signIn()).status, 403);
  const token = jwt.sign({ id: school.id, role: 'SCHOOL' }, env.jwt.secret);
  const review = { action: 'NEED_INFO', reason: 'Bổ sung giấy phép' };
  assert.equal((await call('PATCH', `/school/companies/${co.id}/verify`, review, token)).status, 200);

  const session = await signIn();
  assert.equal(session.status, 200);
  const hr = session.body.token;
  assert.equal((await call('GET', '/company/profile', undefined, hr)).body.verify_note, review.reason);
  const request = { title: 'TTS Go', jobType: 'INTERNSHIP', quantity: 2, description: 'Viết API', workMode: 'HYBRID',
    requirements: 'Biết Go', benefits: 'Thỏa thuận', location: 'HCM', deadline: '2099-01-01', contactPerson: 'Lê Thử' };
  assert.equal((await call('POST', '/company/job-requests', request, hr)).status, 403, 'BR-01');
  assert.equal((await call('POST', '/company/profile/resubmit', {}, hr)).status, 200);
  assert.equal((await one('SELECT verify_status FROM companies WHERE id = ?', [co.id])).verify_status, 'PENDING');
});

scenario('FR-04: nhà trường nhận thông báo có doanh nghiệp mới', async () => {
  const body = { email: 'hr@bao-demo.vn', taxCode: '0311118888', companyName: 'Công ty Báo (demo)' };
  assert.equal((await register(body)).status, 201);
  let found;
  for (let i = 0; i < 40 && !found; i += 1) { // thông báo ghi nền
    found = await one('SELECT link FROM notifications WHERE user_id = ? AND body = ?', [school.id, body.companyName]);
    if (!found) await new Promise((r) => { setTimeout(r, 25); });
  }
  assert.equal(found?.link, '/school/companies');
});

scenario('FR-04: trùng email hoặc mã số thuế trả 409, không để lại tài khoản mồ côi', async () => {
  const email = await register({ email: 'hr@fpt-demo.vn', taxCode: '0311117777' });
  assert.equal(email.status, 409); assert.match(email.body.message, /Email/);
  const tax = await register({ email: 'hr@khac-demo.vn', taxCode: '0398765432' });
  assert.equal(tax.status, 409); assert.match(tax.body.message, /Mã số thuế/);
  assert.equal(await one("SELECT id FROM users WHERE email = 'hr@khac-demo.vn'"), undefined);
});

scenario('FR-04 / BR-01: thiếu hoặc sai dữ liệu trả 400', async () => {
  for (const over of [{ taxCode: ' ' }, { fullName: '' }, { companyName: '' }, { email: 'sai' }, { password: '1234567' },
    { password: 12345678 }, { taxCode: '1'.repeat(21) }, { companyName: 'a'.repeat(201) }]) {
    assert.equal((await register({ email: 'hr@loi-demo.vn', taxCode: '0311116666', ...over })).status, 400, JSON.stringify(over));
  }
});
