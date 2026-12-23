// US-06: tình trạng báo cáo tuần của SV: Đã nộp, Trễ, Chưa đến hạn.
// Lịch tuần giống student.controller.js (reportSchedule): tuần n bắt đầu sau ngày bắt đầu (n-1)*7 ngày,
// hạn nộp là report_weekday của tuần đó (1 = Thứ 2 … 7 = Chủ nhật), không quá ngày kết thúc.
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

export function weekStatus({ startDate, endDate, weekday, today, submittedWeeks }) {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || today < startDate) return { status: null, missingWeeks: [] };
  const done = new Set(submittedWeeks);
  const missingWeeks = [];
  let current = 0;
  for (let n = 1; start + (n - 1) * 7 * DAY <= end; n += 1) {
    const from = start + (n - 1) * 7 * DAY;
    if (iso(from) > today) break;
    current = n;
    const offset = ((weekday || 7) - (new Date(from).getUTCDay() || 7) + 7) % 7;
    if (!done.has(n) && today > iso(Math.min(from + offset * DAY, end))) missingWeeks.push(n);
  }
  // Tuần trước chưa nộp vẫn là Trễ dù tuần này chưa đến hạn
  if (missingWeeks.length) return { status: 'LATE', missingWeeks };
  return { status: done.has(current) ? 'SUBMITTED' : 'NOT_DUE', missingWeeks };
}

// BR-12: độ dài chuỗi tuần trễ liên tiếp có chứa tuần n
export function lateRun(lateWeeks, n) {
  const late = new Set(lateWeeks);
  let from = n;
  let to = n;
  while (late.has(from - 1)) from -= 1;
  while (late.has(to + 1)) to += 1;
  return to - from + 1;
}
