// Test phân quyền và state machine phần Doanh nghiệp (HR, mentor) + GVHD.
// Dùng CSDL giả lập (mock module src/config/db.js), không đụng MySQL thật.
// Chạy: npm test  (cần Node >= 22.3 vì dùng mock.module)
import { test, mock, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

const u = (p) => new URL(`../${p}`, import.meta.url).href;

const S = {};
function reset() {
  Object.assign(S, {
    users: { 1: { company_id: 10 }, 2: { company_id: 20 }, 4: { company_id: null } },
    lecturers: { 7: 70, 8: 80 },
    internships: { 100: { id: 100, status: 'ACTIVE', lecturer_id: 70, mentor_user_id: 5 }, 200: { id: 200, status: 'PENDING_EVAL', lecturer_id: 80, mentor_user_id: 6 }, 300: { id: 300, lecturer_id: null, mentor_user_id: null } },
    reports: { 1000: { id: 1000, internship_id: 100, mentor_confirmed: 0 }, 2000: { id: 2000, internship_id: 200, mentor_confirmed: 0 } },
    apps: { 500: { id: 500, status: 'SUBMITTED', student_id: 9, student_user_id: 99, company_id: 10, title: 'TTS React' } },
    verify: { 10: 'VERIFIED', 20: 'PENDING' },
    clash: null, log: [],
  });
}
reset();

function run(sql, p) {
  S.log.push(sql.replace(/\s+/g, ' ').trim());
  if (/SELECT company_id FROM users/.test(sql)) return S.users[p[0]] ? [S.users[p[0]]] : [];
  if (/SELECT id FROM lecturers WHERE user_id/.test(sql)) return S.lecturers[p[0]] ? [{ id: S.lecturers[p[0]] }] : [];
  if (/SELECT id, lecturer_id FROM internships/.test(sql)) return S.internships[p[0]] ? [S.internships[p[0]]] : [];
  if (/SELECT status FROM internships WHERE id = \? FOR UPDATE/.test(sql)) return [S.internships[p[0]]];
  if (/INSERT INTO audit_logs/.test(sql)) return {};
  if (/SELECT internship_id FROM weekly_reports/.test(sql)) return S.reports[p[0]] ? [S.reports[p[0]]] : [];
  if (/SELECT \* FROM weekly_reports/.test(sql)) return [];
  if (/UPDATE weekly_reports SET lecturer_comment/.test(sql)) return { affectedRows: 1 };
  if (/INSERT INTO evaluations/.test(sql)) return { affectedRows: 1 };
  if (/SELECT wr.id, wr.week_no, wr.mentor_confirmed, i.mentor_user_id/.test(sql)) {
    const r = S.reports[p[0]]; return r ? [{ ...r, mentor_user_id: S.internships[r.internship_id].mentor_user_id }] : [];
  }
  if (/UPDATE weekly_reports SET mentor_confirmed/.test(sql)) { S.reports[p[1]].mentor_confirmed = 1; return { affectedRows: 1 }; }
  if (/FROM applications a[\s\S]*FOR UPDATE/.test(sql)) return S.apps[p[0]] ? [{ ...S.apps[p[0]] }] : [];
  if (/UPDATE applications SET status = \?/.test(sql)) { S.apps[p[1]].status = p[0]; return {}; }
  if (/UPDATE applications SET status = 'INTERVIEW'/.test(sql)) { S.apps[p[0]].status = 'INTERVIEW'; return {}; }
  if (/FROM students WHERE id = \? FOR UPDATE/.test(sql)) return [{ id: p[0] }];
  if (/FROM interviews iv/.test(sql)) return S.clash ? [{ scheduled_at: S.clash }] : [];
  if (/INSERT INTO interviews/.test(sql)) return { insertId: 1 };
  if (/SELECT verify_status FROM companies/.test(sql)) return [{ verify_status: S.verify[p[0]] }];
  if (/INSERT INTO job_requests/.test(sql)) return { insertId: 77 };
  if (/role = 'SCHOOL'/.test(sql)) return [{ id: 3 }];
  if (/INSERT INTO notifications/.test(sql)) return { insertId: 1 };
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

const tok = (id, role) => jwt.sign({ id, role, email: 'x' }, secret);
async function call(method, path, user, body) {
  const headers = { 'content-type': 'application/json' };
  if (user) headers.authorization = `Bearer ${tok(...user)}`;
  const r = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json() };
}
const HR1 = [1, 'COMPANY'], HR2 = [2, 'COMPANY'], GV_A = [7, 'LECTURER'], GV_B = [8, 'LECTURER'];
const MENTOR5 = [5, 'MENTOR'], MENTOR6 = [6, 'MENTOR'], SV = [99, 'STUDENT'];
const future = new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 16);

// ---------- 401 / 403 theo vai trò ----------
test('401 khi chưa đăng nhập', async () => {
  for (const p of ['/lecturer/students', '/company/applicants', '/company/mentor/reports']) {
    assert.equal((await call('GET', p)).status, 401, p);
  }
});
test('403 khi sai vai trò', async () => {
  assert.equal((await call('GET', '/lecturer/students', SV)).status, 403);
  assert.equal((await call('GET', '/company/applicants', MENTOR5)).status, 403);
  assert.equal((await call('GET', '/company/mentor/reports', HR1)).status, 403);
});

// ---------- BR-16 GVHD ----------
test('BR-16/US-06: GVHD xem báo cáo SV của GVHD khác -> 403', async () => {
  reset();
  assert.equal((await call('GET', '/lecturer/internships/200/reports', GV_A)).status, 403);
  assert.equal((await call('GET', '/lecturer/internships/100/reports', GV_A)).status, 200);
  assert.equal((await call('GET', '/lecturer/internships/300/reports', GV_A)).status, 403, 'chưa phân công GVHD');
  assert.equal((await call('GET', '/lecturer/internships/999/reports', GV_A)).status, 404);
});
test('BR-16: GVHD nhận xét báo cáo của SV khác -> 403, rỗng -> 400', async () => {
  reset();
  assert.equal((await call('PATCH', '/lecturer/reports/2000/comment', GV_A, { comment: 'x' })).status, 403);
  assert.equal((await call('PATCH', '/lecturer/reports/1000/comment', GV_A, { comment: '  ' })).status, 400);
  assert.equal((await call('PATCH', '/lecturer/reports/1000/comment', GV_A, { comment: 'Tốt' })).status, 200);
  assert.equal((await call('PATCH', '/lecturer/reports/9/comment', GV_A, { comment: 'x' })).status, 404);
});
test('BR-16: GVHD chấm SV khác -> 403; điểm sai -> 400', async () => {
  reset();
  assert.equal((await call('POST', '/lecturer/internships/200/grade', GV_A, { score: 8 })).status, 403);
  for (const score of ['abc', '', null, -1, 11]) {
    assert.equal((await call('POST', '/lecturer/internships/100/grade', GV_A, { score })).status, 400, String(score));
  }
  assert.equal((await call('POST', '/lecturer/internships/100/grade', GV_A, { score: '8.5' })).status, 200);
  assert.equal((await call('POST', '/lecturer/internships/200/grade', GV_B, { score: 0 })).status, 200);
});

// ---------- BR-13 mentor ----------
test('BR-13: mentor xác nhận báo cáo SV không do mình kèm -> 403; lần 2 -> 409', async () => {
  reset();
  assert.equal((await call('PATCH', '/company/mentor/reports/2000/confirm', MENTOR5, {})).status, 403);
  assert.equal((await call('PATCH', '/company/mentor/reports/9/confirm', MENTOR5, {})).status, 404);
  assert.equal((await call('PATCH', '/company/mentor/reports/1000/confirm', MENTOR5, { note: 'ok' })).status, 200);
  assert.equal((await call('PATCH', '/company/mentor/reports/1000/confirm', MENTOR5, {})).status, 409);
  assert.equal((await call('PATCH', '/company/mentor/reports/2000/confirm', MENTOR6, {})).status, 200);
});

// ---------- State machine đơn ứng tuyển ----------
test('HR doanh nghiệp khác xét đơn -> 403', async () => {
  reset();
  assert.equal((await call('PATCH', '/company/applications/500/status', HR2, { status: 'REVIEWING' })).status, 403);
  assert.equal((await call('PATCH', '/company/applications/9/status', HR1, { status: 'REVIEWING' })).status, 404);
});
test('Bước chuyển hợp lệ: SUBMITTED -> REVIEWING -> OFFERED', async () => {
  reset();
  assert.equal((await call('PATCH', '/company/applications/500/status', HR1, { status: 'REVIEWING' })).status, 200);
  assert.equal(S.apps[500].status, 'REVIEWING');
  assert.equal((await call('PATCH', '/company/applications/500/status', HR1, { status: 'OFFERED' })).status, 200);
  assert.equal(S.apps[500].status, 'OFFERED');
  assert.ok(S.log.some((l) => l.includes('INSERT INTO notifications')), 'SV được báo kết quả');
});
test('Bước chuyển trái phép -> 409 (Không đạt -> Đang xét, Đã nộp -> Trúng tuyển, Rút đơn -> ...)', async () => {
  reset(); S.apps[500].status = 'REJECTED';
  assert.equal((await call('PATCH', '/company/applications/500/status', HR1, { status: 'REVIEWING' })).status, 409);
  reset();
  assert.equal((await call('PATCH', '/company/applications/500/status', HR1, { status: 'OFFERED' })).status, 409);
  for (const st of ['WITHDRAWN', 'ACCEPTED', 'OFFERED']) {
    reset(); S.apps[500].status = st;
    assert.equal((await call('PATCH', '/company/applications/500/status', HR1, { status: 'REJECTED' })).status, 409, st);
  }
});
test('PATCH INTERVIEW hoặc trạng thái lạ -> 400', async () => {
  reset(); S.apps[500].status = 'REVIEWING';
  assert.equal((await call('PATCH', '/company/applications/500/status', HR1, { status: 'INTERVIEW' })).status, 400);
  assert.equal((await call('PATCH', '/company/applications/500/status', HR1, { status: 'ACCEPTED' })).status, 400);
});

// ---------- FR-11 lịch phỏng vấn ----------
test('FR-11: đặt lịch từ Đang xét -> Mời phỏng vấn', async () => {
  reset(); S.apps[500].status = 'REVIEWING';
  const r = await call('POST', '/company/applications/500/interviews', HR1, { scheduledAt: future });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(S.apps[500].status, 'INTERVIEW');
});
test('FR-11: đặt lịch ở trạng thái sai -> 409; trùng giờ -> 409; quá khứ -> 400; DN khác -> 403', async () => {
  reset();
  assert.equal((await call('POST', '/company/applications/500/interviews', HR1, { scheduledAt: future })).status, 409, 'SUBMITTED');
  reset(); S.apps[500].status = 'REVIEWING'; S.clash = '2027-01-01 09:00:00';
  assert.equal((await call('POST', '/company/applications/500/interviews', HR1, { scheduledAt: future })).status, 409);
  assert.equal(S.apps[500].status, 'REVIEWING', 'không đổi trạng thái khi trùng');
  reset(); S.apps[500].status = 'REVIEWING';
  assert.equal((await call('POST', '/company/applications/500/interviews', HR1, { scheduledAt: '2020-01-01T09:00' })).status, 400);
  assert.equal((await call('POST', '/company/applications/500/interviews', HR1, { scheduledAt: future, mode: 'ZOOM' })).status, 400);
  assert.equal((await call('POST', '/company/applications/500/interviews', HR2, { scheduledAt: future })).status, 403);
});

// ---------- FR-05 / BR-01 / BR-03 ----------
const validReq = () => ({ title: 'TTS Node', jobType: 'INTERNSHIP', quantity: 2, requirements: 'JS', benefits: 'Thỏa thuận', location: 'HCM', deadline: '2099-01-01',
  description: 'Làm API', workMode: 'ONSITE', contactPerson: 'Lê HR' });
test('BR-01: DN chưa xác minh gửi yêu cầu -> 403', async () => {
  reset();
  assert.equal((await call('POST', '/company/job-requests', HR2, validReq())).status, 403);
  assert.equal((await call('POST', '/company/job-requests', [4, 'COMPANY'], validReq())).status, 403, 'chưa gắn DN');
});
test('BR-03: thiếu trường -> 400 và nêu tên trường', async () => {
  reset();
  for (const [k, v] of [['title', ''], ['jobType', 'X'], ['quantity', 0], ['quantity', 1.5], ['requirements', ''], ['benefits', ''], ['location', ''], ['description', ''], ['workMode', 'X'], ['contactPerson', ' '], ['deadline', '31/12/2099'], ['deadline', '2000-01-01']]) {
    const r = await call('POST', '/company/job-requests', HR1, { ...validReq(), [k]: v });
    assert.equal(r.status, 400, `${k}=${v}`);
  }
  const r = await call('POST', '/company/job-requests', HR1, { ...validReq(), benefits: '' });
  assert.match(r.body.message, /phụ cấp/);
});
test('US-01: gửi thành công -> 201 và nhà trường nhận thông báo', async () => {
  reset();
  const r = await call('POST', '/company/job-requests', HR1, validReq());
  assert.equal(r.status, 201);
  assert.ok(S.log.some((l) => l.includes('INSERT INTO notifications')));
});
