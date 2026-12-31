// Test API cho các màn hình HR (lịch PV, mentor, thực tập sinh, phiếu đánh giá) và mentor.
// CSDL giả lập như company-lecturer.test.js. Chạy: npm test
import { test, mock, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

const u = (p) => new URL(`../${p}`, import.meta.url).href;

const S = {};
function reset() {
  Object.assign(S, {
    users: {
      1: { id: 1, role: 'COMPANY', company_id: 10, is_active: 1 },
      2: { id: 2, role: 'COMPANY', company_id: 20, is_active: 1 },
      5: { id: 5, role: 'MENTOR', company_id: 10, is_active: 1 },
      6: { id: 6, role: 'MENTOR', company_id: 20, is_active: 1 },
      7: { id: 7, role: 'MENTOR', company_id: 10, is_active: 0 },
      9: { id: 9, role: 'STUDENT', company_id: null, is_active: 1 },
    },
    internships: {
      100: { id: 100, status: 'ACTIVE', company_id: 10, mentor_user_id: null },
      200: { id: 200, status: 'ACTIVE', company_id: 20, mentor_user_id: 6 },
      300: { id: 300, status: 'DROPPED', company_id: 10, mentor_user_id: null },
    },
    evals: new Set(), inserted: [], log: [],
  });
}
reset();

function run(sql, p) {
  S.log.push(sql.replace(/\s+/g, ' ').trim());
  if (/SELECT company_id FROM users WHERE id/.test(sql)) return S.users[p[0]] ? [S.users[p[0]]] : [];
  if (/SELECT id, role, company_id FROM users WHERE id/.test(sql)) return S.users[p[0]] ? [S.users[p[0]]] : [];
  if (/UPDATE users SET is_active/.test(sql)) { S.users[p[1]].is_active = p[0]; return {}; }
  if (/INSERT INTO users/.test(sql)) {
    if (Object.values(S.users).some((x) => x.email === p[0])) throw Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' });
    S.inserted.push({ table: 'users', p }); return { insertId: 50 };
  }
  if (/SELECT id, status, company_id, mentor_user_id FROM internships/.test(sql)) return S.internships[p[0]] ? [S.internships[p[0]]] : [];
  if (/SELECT id, status FROM internships WHERE id = \? FOR UPDATE/.test(sql)) return [S.internships[p[0]]];
  if (/SELECT id FROM users WHERE id = \? AND role = 'MENTOR'/.test(sql)) {
    const m = S.users[p[0]];
    return m && m.role === 'MENTOR' && m.company_id === p[1] && m.is_active ? [{ id: m.id }] : [];
  }
  if (/SELECT s.user_id FROM internships i/.test(sql)) return [{ user_id: 9 }];
  if (/INSERT INTO notifications/.test(sql)) return {};
  if (/UPDATE internships SET mentor_user_id/.test(sql)) { S.internships[p[1]].mentor_user_id = p[0]; return {}; }
  if (/SELECT id FROM evaluations WHERE internship_id/.test(sql)) return S.evals.has(p[0]) ? [{ id: 1 }] : [];
  if (/INSERT INTO evaluations/.test(sql)) { S.evals.add(p[0]); return { insertId: 1 }; }
  if (/FROM interviews iv/.test(sql) || /FROM internships i/.test(sql) || /role = 'MENTOR' AND company_id/.test(sql)) return [];
  throw new Error('SQL chưa giả lập: ' + sql);
}

mock.module(u('src/config/db.js'), {
  namedExports: {
    pool: { end() {} },
    query: async (sql, p = []) => run(sql, p),
    transaction: async (fn) => fn({ execute: async (sql, p = []) => [run(sql, p)] }),
  },
});

let base, server, secret;
before(async () => {
  secret = (await import(u('src/config/env.js'))).env.jwt.secret;
  const app = (await import(u('src/app.js'))).default;
  server = app.listen(0); await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());

async function call(method, path, user, body) {
  const headers = { 'content-type': 'application/json' };
  if (user) headers.authorization = `Bearer ${jwt.sign({ id: user[0], role: user[1], email: 'x' }, secret)}`;
  const r = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json() };
}
const HR1 = [1, 'COMPANY'], HR2 = [2, 'COMPANY'], MENTOR5 = [5, 'MENTOR'], SV = [9, 'STUDENT'];

test('401/403 theo vai trò cho API màn hình mới', async () => {
  for (const p of ['/company/interviews', '/company/mentors', '/company/interns', '/company/mentor/interns']) {
    assert.equal((await call('GET', p)).status, 401, p);
  }
  for (const p of ['/company/interviews', '/company/mentors', '/company/interns']) {
    assert.equal((await call('GET', p, MENTOR5)).status, 403, p);
    assert.equal((await call('GET', p, SV)).status, 403, p);
  }
  assert.equal((await call('GET', '/company/mentor/interns', HR1)).status, 403);
  assert.equal((await call('GET', '/company/mentor/interns', MENTOR5)).status, 200);
});

test('BR-20: HR tạo mentor – kiểm tra dữ liệu, gắn đúng doanh nghiệp', async () => {
  reset();
  const ok = { fullName: 'Mentor Mới', email: 'Moi@Demo.vn', password: '12345678' };
  for (const bad of [{ ...ok, email: 'abc' }, { ...ok, fullName: ' ' }, { ...ok, password: '123' }]) {
    assert.equal((await call('POST', '/company/mentors', HR1, bad)).status, 400);
  }
  assert.equal((await call('POST', '/company/mentors', HR1, ok)).status, 201);
  const [email, hash, name, cid] = S.inserted[0].p;
  assert.equal(email, 'moi@demo.vn');
  assert.notEqual(hash, '123456', 'mật khẩu phải được băm (NFR-01)');
  assert.equal(name, 'Mentor Mới');
  assert.equal(cid, 10, 'mentor thuộc DN của HR đang đăng nhập');
});

test('BR-20: email mentor trùng -> 409', async () => {
  reset(); S.users[5].email = 'trung@demo.vn';
  assert.equal((await call('POST', '/company/mentors', HR1, { fullName: 'A', email: 'trung@demo.vn', password: '12345678' })).status, 409);
});

test('BR-20: khóa mentor DN khác -> 403; không phải mentor -> 404; khóa/mở khóa được', async () => {
  reset();
  assert.equal((await call('PATCH', '/company/mentors/6/active', HR1, { active: false })).status, 403);
  assert.equal((await call('PATCH', '/company/mentors/9/active', HR1, { active: false })).status, 404);
  assert.equal((await call('PATCH', '/company/mentors/5/active', HR1, {})).status, 400);
  assert.equal((await call('PATCH', '/company/mentors/5/active', HR1, { active: false })).status, 200);
  assert.equal(S.users[5].is_active, 0);
  assert.equal((await call('PATCH', '/company/mentors/5/active', HR1, { active: true })).status, 200);
  assert.equal(S.users[5].is_active, 1);
});

test('Giao mentor: thực tập DN khác -> 403; mentor DN khác hoặc đã khóa -> 400; không ACTIVE -> 409', async () => {
  reset();
  assert.equal((await call('PATCH', '/company/interns/200/mentor', HR1, { mentorUserId: 5 })).status, 403);
  assert.equal((await call('PATCH', '/company/interns/999/mentor', HR1, { mentorUserId: 5 })).status, 404);
  assert.equal((await call('PATCH', '/company/interns/100/mentor', HR1, { mentorUserId: 6 })).status, 400, 'mentor DN khác');
  assert.equal((await call('PATCH', '/company/interns/100/mentor', HR1, { mentorUserId: 7 })).status, 400, 'mentor đã khóa');
  assert.equal((await call('PATCH', '/company/interns/300/mentor', HR1, { mentorUserId: 5 })).status, 409);
  assert.equal((await call('PATCH', '/company/interns/100/mentor', HR1, { mentorUserId: 5 })).status, 200);
  assert.equal(S.internships[100].mentor_user_id, 5);
});

test('FR-22: phiếu đánh giá – DN khác 403, điểm sai 400, nộp 1 lần (lần 2 -> 409)', async () => {
  reset();
  const scores = { expertise: 9, quality: 8, attitude: 8, teamwork: 8, learning: 8 };
  const ok = { scores, comment: 'Chăm chỉ' };
  assert.equal((await call('POST', '/company/interns/200/evaluation', HR1, ok)).status, 403);
  for (const bad of [...[11, 'abc', '', undefined].map((quality) => ({ ...ok, scores: { ...scores, quality } })), { ...ok, comment: '' }, { comment: 'x' }]) {
    assert.equal((await call('POST', '/company/interns/100/evaluation', HR1, bad)).status, 400);
  }
  assert.equal((await call('POST', '/company/interns/300/evaluation', HR1, ok)).status, 409, 'thực tập đã hủy');
  assert.equal((await call('POST', '/company/interns/100/evaluation', HR1, ok)).status, 201);
  assert.equal((await call('POST', '/company/interns/100/evaluation', HR1, ok)).status, 409);
  assert.equal((await call('POST', '/company/interns/200/evaluation', HR2, ok)).status, 201);
});

test('BR-16: danh sách chỉ lọc theo DN / mentor đang đăng nhập', async () => {
  reset();
  await call('GET', '/company/interns', HR1);
  assert.ok(S.log.some((l) => l.includes('WHERE i.company_id = ?')));
  S.log = [];
  await call('GET', '/company/mentor/interns', MENTOR5);
  assert.ok(S.log.some((l) => l.includes('WHERE i.mentor_user_id = ?')));
});
