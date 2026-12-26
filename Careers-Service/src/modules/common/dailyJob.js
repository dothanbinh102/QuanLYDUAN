// Job hằng ngày (FR-20, BR-12): quét báo cáo tuần trễ hạn, tự đóng bài và tự kết thúc thực tập.
// Chạy lúc DAILY_JOB_TIME (mặc định 00:05) và một lần khi khởi động server, để không sót
// nếu máy chủ tắt đúng giờ quét. Chạy lại nhiều lần không gửi trùng cảnh báo.
import { query, transaction } from '../../config/db.js';
import { audit, autoClosePosts, autoEndInternships, getSettings } from '../school/school.service.js';
import { lateRun, weekStatus } from '../lecturer/lecturer.week.js';
import { emailNotification } from './mailer.js';
import { notify } from './notification.routes.js';

const ALERT = 'LATE_REPORT_ALERT'; // audit_logs: to_status = 'W<tuần>' là tuần đã cảnh báo
const parseWeeks = (s) => (s || '').split(',').filter(Boolean).map(Number);

// Cảnh báo 1 thực tập. Khóa dòng thực tập để 2 lần quét cùng lúc không gửi trùng.
async function alertInternship(id, threshold, schoolIds) {
  const mails = []; // gửi email sau khi commit, để lỗi giữa chừng không gửi nhầm
  const alerted = await transaction(async (c) => {
    const send = async (...args) => { await notify(...args, c); mails.push(args); };
    const [[it]] = await c.execute(
      `SELECT i.id, i.status, COALESCE(i.start_date, p.start_date) start_date, COALESCE(i.end_date, p.end_date) end_date,
              p.report_weekday, CURRENT_DATE() today, u.id student_user_id, u.full_name, s.student_code, l.user_id lecturer_user_id
       FROM internships i JOIN students s ON s.id = i.student_id JOIN users u ON u.id = s.user_id
       LEFT JOIN internship_periods p ON p.id = i.period_id
       LEFT JOIN lecturers l ON l.id = i.lecturer_id
       WHERE i.id = ? FOR UPDATE`, [id]);
    if (it?.status !== 'ACTIVE') return 0;
    const [[r]] = await c.execute(
      `SELECT GROUP_CONCAT(week_no) submitted, GROUP_CONCAT(IF(is_late = 1, week_no, NULL)) late
       FROM weekly_reports WHERE internship_id = ?`, [id]);
    const { missingWeeks } = weekStatus({
      startDate: it.start_date, endDate: it.end_date, weekday: it.report_weekday, today: it.today,
      submittedWeeks: parseWeeks(r.submitted),
    });
    const [sent] = await c.execute(
      "SELECT to_status FROM audit_logs WHERE entity = 'internship' AND entity_id = ? AND action = ?", [id, ALERT]);
    const alerted = new Set(sent.map((x) => x.to_status));
    const lateSubmitted = parseWeeks(r.late);
    // Tuần nộp trễ cũng tính vào chuỗi trễ liên tiếp (BR-12)
    const lateWeeks = [...new Set([...missingWeeks, ...lateSubmitted])];
    const freshMissing = missingWeeks.filter((n) => !alerted.has(`W${n}`));
    // Nếu SV nộp trễ liên tiếp đủ ngưỡng trước khi job chạy (không còn missing), vẫn cảnh báo GVHD và Khoa
    const freshLateOnly = lateSubmitted.filter((n) => !alerted.has(`W${n}`) && lateRun(lateWeeks, n) >= threshold);
    const fresh = [...new Set([...freshMissing, ...freshLateOnly])].sort((a, b) => a - b);
    if (!fresh.length) return 0;

    const who = `${it.full_name} (${it.student_code})`;
    const run = Math.max(...fresh.map((n) => lateRun(lateWeeks, n)));
    const serious = run >= threshold;

    if (freshMissing.length) {
      const missingStr = freshMissing.join(', ');
      await send(it.student_user_id, `Bạn chưa nộp báo cáo tuần ${missingStr}`,
        'Báo cáo đã quá hạn. Nộp ngay để GVHD theo dõi được tiến độ.', '/student/reports');
    }
    if (it.lecturer_user_id) {
      await send(it.lecturer_user_id, `${who} trễ báo cáo tuần ${fresh.join(', ')}`,
        serious ? `Đã trễ ${run} tuần liên tiếp, Khoa cũng được báo.` : null, `/lecturer/students/${id}`);
    }
    if (serious) {
      const detail = missingWeeks.length
        ? `Chưa nộp tuần ${missingWeeks.join(', ')}.`
        : `Nộp trễ tuần ${lateSubmitted.join(', ')}.`;
      for (const uid of schoolIds) {
        await send(uid, `${who} trễ báo cáo ${run} tuần liên tiếp`,
          `${detail}${it.lecturer_user_id ? '' : ' Sinh viên chưa có GVHD.'}`,
          '/school/internships');
      }
    }
    for (const n of fresh) {
      await audit(c, null, ALERT, 'internship', id, null, `W${n}`, serious ? `Trễ ${run} tuần liên tiếp` : 'Quá hạn nộp');
    }
    return 1;
  });
  mails.forEach((m) => emailNotification(...m));
  return alerted;
}

export async function scanLateReports() {
  const threshold = (await getSettings()).late_weeks_alert || 2;
  const schoolIds = (await query("SELECT id FROM users WHERE role = 'SCHOOL' AND is_active = 1")).map((u) => u.id);
  let alerted = 0;
  for (const { id } of await query("SELECT id FROM internships WHERE status = 'ACTIVE'")) {
    // Một hồ sơ lỗi không làm dừng cả lượt quét
    try { alerted += await alertInternship(id, threshold, schoolIds); } catch (e) {
      console.error(`Quét báo cáo trễ lỗi (thực tập ${id}):`, e.message);
    }
  }
  return alerted;
}

// Quét trễ trước khi kết thúc thực tập, để tuần cuối cùng cũng được cảnh báo
export async function runDailyJob() {
  const alerted = await scanLateReports();
  await autoEndInternships();
  await autoClosePosts();
  return { alerted };
}

// Số mili giây tới lần chạy kế tiếp; giờ sai định dạng thì dùng 00:05
export function msUntil(time, now = new Date()) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(time || '') || [null, 0, 5];
  const next = new Date(now);
  next.setHours(Number(m[1]), Number(m[2]), 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  return next - now;
}

export function startDailyJob(time = process.env.DAILY_JOB_TIME || '00:05') {
  const run = () => runDailyJob()
    .then(({ alerted }) => console.log(`Job hằng ngày: cảnh báo ${alerted} sinh viên trễ báo cáo`))
    .catch((e) => console.error('Job hằng ngày lỗi:', e.message));
  const schedule = () => setTimeout(() => run().finally(schedule), msUntil(time)).unref();
  schedule();
  return run();
}
