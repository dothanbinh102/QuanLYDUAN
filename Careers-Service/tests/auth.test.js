import { after, before, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const roles = ['SCHOOL', 'STUDENT', 'COMPANY', 'MENTOR', 'LECTURER'];
const password = 'demo-auth-test';
const passwordHash = await bcrypt.hash(password, 4);
const users = roles.map((role, index) => ({
  id: index + 1,
  email: role.toLowerCase() + '@example.test',
  role,
  password_hash: passwordHash,
  is_active: true,
}));

mock.module(new URL('../src/config/db.js', import.meta.url).href, {
  namedExports: {
    pool: {},
    transaction: async () => {},
    query: async (sql, [value, id, previousHash]) => {
      if (sql.startsWith('UPDATE users SET password_hash')) {
        const user = users.find((item) => item.id === id && item.is_active && item.password_hash === previousHash);
        if (!user) return { affectedRows: 0 };
        user.password_hash = value;
        return { affectedRows: 1 };
      }
      const key = sql.includes('WHERE email =') ? 'email' : 'id';
      return users.filter((user) => user[key] === value || String(user[key]) === value);
    },
  },
});

let server, baseURL, secret;
before(async () => {
  const { default: app } = await import('../src/app.js');
  secret = (await import('../src/config/env.js')).env.jwt.secret;
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseURL = 'http://127.0.0.1:' + server.address().port + '/api';
});
after(() => server?.close());

function login(email, enteredPassword = password) {
  return fetch(baseURL + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: enteredPassword }),
  });
}

function refresh(cookie) {
  return fetch(baseURL + '/auth/refresh', { method: 'POST', headers: { Cookie: cookie } });
}

test('FR-01 / NFR-01: đăng nhập và nhận access token 15 phút theo đúng vai trò', async () => {
  for (const { email, role } of users) {
    const response = await login(email);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('set-cookie'), /HttpOnly/);
    assert.match(response.headers.get('set-cookie'), /SameSite=Strict/);
    const { token, user } = await response.json();
    assert.equal(user.role, role);
    assert.equal(user.password_hash, undefined);
    const claims = jwt.verify(token, secret);
    assert.equal(claims.exp - claims.iat, 900);
    const me = await fetch(baseURL + '/auth/me', {
      headers: { Authorization: 'Bearer ' + token },
    });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).role, role);
  }
});

test('FR-01 / BR-16: thiếu token hoặc sai vai trò bị chặn', async () => {
  assert.equal((await fetch(baseURL + '/school/dashboard')).status, 401);
  const { token } = await (await login(users[1].email)).json();
  const denied = await fetch(baseURL + '/school/dashboard', {
    headers: { Authorization: 'Bearer ' + token },
  });
  assert.equal(denied.status, 403);
});

test('NFR-01: token hết hạn bị từ chối và refresh cookie cấp access token mới', async () => {
  const { id, email, role } = users[1];
  const expired = jwt.sign({ id, email, role }, secret, { expiresIn: -1 });
  const unauthorized = await fetch(baseURL + '/auth/me', {
    headers: { Authorization: 'Bearer ' + expired },
  });
  assert.equal(unauthorized.status, 401);

  const loginResponse = await login(email);
  const cookie = loginResponse.headers.get('set-cookie').split(';')[0];
  const refreshResponse = await refresh(cookie);
  assert.equal(refreshResponse.status, 200);
  const { token } = await refreshResponse.json();
  assert.equal(jwt.verify(token, secret).id, id);
});

test('NFR-01: từ chối cookie sai và không chấp nhận refresh token làm Bearer token', async () => {
  const response = await login(users[2].email);
  const cookie = response.headers.get('set-cookie').split(';')[0];
  const wrongType = await fetch(baseURL + '/auth/me', {
    headers: { Authorization: 'Bearer ' + cookie.slice('thb_refresh='.length) },
  });
  assert.equal(wrongType.status, 401);
  assert.equal((await refresh(cookie + 'invalid')).status, 401);
});

test('BR-20: từ chối sai mật khẩu và tài khoản đã khóa không thể đăng nhập hoặc refresh', async () => {
  const user = users[3];
  assert.equal((await login(user.email, 'sai')).status, 401);
  const response = await login(user.email);
  const cookie = response.headers.get('set-cookie').split(';')[0];
  user.is_active = false;
  try {
    assert.equal((await login(user.email)).status, 403);
    assert.equal((await refresh(cookie)).status, 401);
  } finally {
    user.is_active = true;
  }
});

test('FR-01: đăng xuất gửi chỉ thị xóa refresh cookie', async () => {
  const response = await fetch(baseURL + '/auth/logout', { method: 'POST' });
  assert.equal(response.status, 204);
  assert.match(response.headers.get('set-cookie'), /^thb_refresh=;/);
  assert.match(response.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/);
});

function postAuth(path, data) {
  return fetch(baseURL + '/auth/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

test('FR-01 / BR-20: email đặt lại, một lần sử dụng và thu hồi phiên cũ', async () => {
  const { setTransport } = await import('../src/modules/common/mailer.js');
  const mails = [];
  setTransport({ sendMail: async (mail) => { mails.push(mail); } });
  const originalRedirect = process.env.MAIL_REDIRECT_TO;
  delete process.env.MAIL_REDIRECT_TO;
  const student = users[1];
  try {
    const oldLogin = await login(student.email);
    const cookie = oldLogin.headers.get('set-cookie').split(';')[0];
    const { token: access } = await oldLogin.json();
    const known = await postAuth('forgot-password', { email: student.email });
    const unknown = await postAuth('forgot-password', { email: 'unknown@example.test' });
    assert.equal(known.status, 202);
    assert.equal(unknown.status, 202);
    assert.deepEqual(await known.json(), await unknown.json());
    assert.equal(mails.length, 1);
    assert.equal(mails[0].to, student.email);
    const url = new URL(mails[0].text.match(/https?:\/\/\S+/)[0]);
    assert.equal(url.pathname, '/reset-password');
    const token = new URLSearchParams(url.hash.slice(1)).get('token');
    const claims = jwt.decode(token);
    assert.equal(claims.exp - claims.iat, Number(process.env.PASSWORD_RESET_MINUTES || 30) * 60);
    const newPassword = 'New-password-UI';
    const body = { token, password: newPassword, confirmation: newPassword };
    assert.equal((await postAuth('reset-password', { ...body, token: 'invalid' })).status, 400);
    assert.equal((await postAuth('reset-password', { ...body, confirmation: 'different' })).status, 400);
    const responses = await Promise.all([postAuth('reset-password', body), postAuth('reset-password', body)]);
    assert.deepEqual(responses.map((r) => r.status).sort(), [200, 400]);
    assert.equal(mails.length, 2);
    assert.equal(mails[1].to, student.email);
    assert.ok(!mails[1].text.includes(newPassword));
    assert.equal((await login(student.email)).status, 401);
    assert.equal((await login(student.email, newPassword)).status, 200);
    assert.equal((await refresh(cookie)).status, 401);
    const me = await fetch(baseURL + '/auth/me', { headers: { Authorization: 'Bearer ' + access } });
    assert.equal(me.status, 401);
  } finally {
    student.password_hash = passwordHash;
    setTransport(null);
    if (originalRedirect === undefined) delete process.env.MAIL_REDIRECT_TO;
    else process.env.MAIL_REDIRECT_TO = originalRedirect;
  }
});
