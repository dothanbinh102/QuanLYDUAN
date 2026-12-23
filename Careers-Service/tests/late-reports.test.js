// FR-20, FR-21, BR-12: job quét báo cáo trễ và thông báo trong app, trên DB riêng "<DB_NAME>_late_test".
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';

await import('dotenv/config');
process.env.DB_NAME = `${process.env.DB_NAME || 'thb_careers'}_late_test`;
const { env } = await import('../src/config/env.js');
let ready = true;
try {
  const { database, ...config } = env.db;
  const c = await mysql.createConnection({ ...config, multipleStatements: true });
  try {
    await c.query((await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8')).replaceAll('thb_careers', database));
  } finally { await c.end(); }
} catch (e) {
  if (!['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ER_ACCESS_DENIED_ERROR'].includes(e.code)) throw e;
  ready = false;
  console.warn('Bỏ qua test báo cáo trễ – MySQL không khả dụng:', e.code);
}
const scenario = (title, run) => test(title, { skip: !ready && 'không có MySQL' }, run);
const { msUntil, runDailyJob, scanLateReports } = await import('../src/modules/common/dailyJob.js');
const { lateRun } = await import('../src/modules/lecturer/lecturer.week.js');
const { pool, query, transaction } = await import('../src/config/db.js');

let server, base, it, sv, gv, school;
const one = async (sql, p) => (await query(sql, p))[0];
const inbox = (uid) => query('SELECT * FROM notifications WHERE user_id = ? ORDER BY id', [uid]);
before(async () => {
  if (!ready) return;
  await transaction((await import('../database/seed.js')).seedData);
  // Chỉ để lại thực tập của Cường (GVHD An); hạn nộp là ngày thứ 7 của mỗi tuần thực tập
  await query("UPDATE internships SET status = 'FINALIZED' WHERE status = 'ACTIVE'");
  it = await one(`SELECT i.id, i.period_id, s.user_id FROM internships i JOIN students s ON s.id = i.student_id
                  JOIN users u ON u.id = s.user_id WHERE u.email = 'sv.cuong@thb.edu.vn'`);
  gv = await one("SELECT l.id, l.user_id FROM lecturers l JOIN users u ON u.id = l.user_id WHERE u.email = 'gv.an@thb.edu.vn'");
  sv = it.user_id;
  school = (await one("SELECT id FROM users WHERE role = 'SCHOOL'")).id;
  await query("UPDATE internships SET status = 'ACTIVE', lecturer_id = ? WHERE id = ?", [gv.id, it.id]);
  server = (await import('../src/app.js')).default.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => { server?.close(); await pool.end(); });

// Cho hôm nay là ngày thứ n kể từ ngày bắt đầu (0 = ngày đầu tiên)
async function dayOf(n) {
  await query('UPDATE internships SET start_date = CURDATE() - INTERVAL ? DAY, end_date = CURDATE() + INTERVAL 60 DAY WHERE id = ?', [n, it.id]);
  await query(`UPDATE internship_periods SET report_weekday = WEEKDAY(CURDATE() - INTERVAL ? DAY + INTERVAL 6 DAY) + 1 WHERE id = ?`, [n, it.period_id]);
}
async function call(method, path, user) {
  const headers = user ? { authorization: `Bearer ${jwt.sign({ id: user[0], role: user[1] }, env.jwt.secret)}` } : {};
  const r = await fetch(base + path, { method, headers });
  return { status: r.status, body: await r.json() };
}

scenario('BR-12: đúng ngày hạn chưa cảnh báo; quá hạn 1 tuần báo SV và GVHD, chưa báo Khoa', async () => {
  await dayOf(6);
  assert.equal(await scanLateReports(), 0);
  await dayOf(7);
  assert.equal(await scanLateReports(), 1);
  assert.match((await inbox(sv))[0].title, /chưa nộp báo cáo tuần 1/);
  const [g] = await inbox(gv.user_id);
  assert.match(g.title, /Cường.*tuần 1/);
  assert.equal(g.link, `/lecturer/students/${it.id}`);
  assert.equal((await inbox(school)).length, 0);
});
scenario('Quét lại, kể cả 2 lượt cùng lúc, không gửi trùng', async () => {
  await query("DELETE FROM audit_logs WHERE action = 'LATE_REPORT_ALERT'");
  await query('DELETE FROM notifications');
  const r = await Promise.all([scanLateReports(), scanLateReports()]);
  assert.equal(r[0] + r[1], 1);
  assert.equal(await scanLateReports(), 0);
  assert.equal((await inbox(gv.user_id)).length, 1);
});
scenario('BR-12: trễ 2 tuần liên tiếp báo cả Khoa; tuần nộp trễ vẫn tính vào chuỗi', async () => {
  await query("INSERT INTO weekly_reports (internship_id, week_no, content, is_late) VALUES (?, 1, 'x', 1)", [it.id]);
  await dayOf(14);
  assert.equal(await scanLateReports(), 1);
  const [k] = await inbox(school);
  assert.match(k.title, /trễ báo cáo 2 tuần liên tiếp/);
});
scenario('Số tuần cảnh báo là tham số; tuần trước đúng hạn thì không báo Khoa', async () => {
  await query('DELETE FROM notifications');
  await query("DELETE FROM audit_logs WHERE action = 'LATE_REPORT_ALERT'");
  await query('UPDATE weekly_reports SET is_late = 0 WHERE internship_id = ?', [it.id]);
  assert.equal(await scanLateReports(), 1);
  assert.equal((await inbox(school)).length, 0);
  await query("DELETE FROM audit_logs WHERE action = 'LATE_REPORT_ALERT'");
  await query("UPDATE settings SET value = '1' WHERE `key` = 'late_weeks_alert'");
  await scanLateReports();
  assert.equal((await inbox(school)).length, 1);
});
scenario('Hết kỳ: tuần cuối vẫn được cảnh báo trước khi chuyển Chờ đánh giá', async () => {
  await query('DELETE FROM notifications');
  await query('UPDATE internships SET start_date = CURDATE() - INTERVAL 21 DAY, end_date = CURDATE() - INTERVAL 1 DAY WHERE id = ?', [it.id]);
  assert.deepEqual(await runDailyJob(), { alerted: 1 });
  assert.match((await inbox(sv))[0].title, /3/);
  assert.equal((await one('SELECT status FROM internships WHERE id = ?', [it.id])).status, 'PENDING_EVAL');
  assert.deepEqual(await runDailyJob(), { alerted: 0 });
});
scenario('FR-21: đếm chưa đọc, đọc từng cái, đọc tất cả; 401/403/404', async () => {
  const me = [sv, 'STUDENT'];
  await query('DELETE FROM notifications');
  for (const t of ['a', 'b', 'c']) await query('INSERT INTO notifications (user_id, title) VALUES (?,?)', [sv, t]);
  const list = (await call('GET', '/notifications', me)).body;
  assert.deepEqual(list.map((n) => n.title), ['c', 'b', 'a']);
  assert.equal((await call('GET', '/notifications/unread-count')).status, 401);
  assert.equal((await call('GET', '/notifications/unread-count', me)).body.count, 3);
  assert.equal((await call('PATCH', `/notifications/${list[0].id}/read`, [school, 'SCHOOL'])).status, 403);
  assert.equal((await call('PATCH', '/notifications/999999/read', me)).status, 404);
  assert.equal((await call('PATCH', `/notifications/${list[0].id}/read`, me)).status, 200);
  assert.equal((await call('GET', '/notifications/unread-count', me)).body.count, 2);
  assert.equal((await call('PATCH', '/notifications/read-all', me)).status, 200);
  assert.equal((await call('GET', '/notifications/unread-count', me)).body.count, 0);
});
test('lateRun và giờ chạy kế tiếp', () => {
  assert.equal(lateRun([1, 2, 4], 2), 2);
  assert.equal(lateRun([1, 2, 4], 4), 1);
  const at = (h, m) => new Date(2026, 11, 23, h, m);
  assert.equal(msUntil('00:05', at(0, 0)), 5 * 60000);
  assert.equal(msUntil('00:05', at(0, 5)), 24 * 3600000);
  assert.equal(msUntil('sai', at(0, 0)), 5 * 60000);
});
