// Phần dùng riêng cho các màn hình Nhà trường (Bình)
import { schoolApi } from '../../api/index.js';
import { useFetch } from '../../components/ui.jsx';
import './school.css';

// Nhãn tiếng Việt cho trạng thái phía Nhà trường (docs/trang-thai.md)
const LABELS = {
  company: {
    PENDING: ['Chờ xác minh', 'warn'], NEED_INFO: ['Cần bổ sung', 'warn'], VERIFIED: ['Đã xác minh', 'ok'],
    REJECTED: ['Từ chối', 'bad'], SUSPENDED: ['Tạm khóa', 'bad'],
  },
  request: {
    DRAFT: ['Nháp', 'mute'], SUBMITTED: ['Đã gửi', 'info'], REVIEWING: ['Đang xem xét', 'info'],
    NEED_INFO: ['Cần bổ sung', 'warn'], REJECTED: ['Từ chối', 'bad'], APPROVED: ['Đã duyệt', 'ok'],
  },
  post: {
    DRAFT: ['Bản nháp', 'mute'], PUBLISHED: ['Đã xuất bản', 'ok'], PAUSED: ['Tạm dừng', 'warn'], CLOSED: ['Đã đóng', 'mute'],
  },
  period: { DRAFT: ['Nháp', 'mute'], OPEN: ['Đang mở', 'info'], RUNNING: ['Đang diễn ra', 'ok'], CLOSED: ['Đã đóng', 'mute'] },
  internship: {
    PENDING_CONFIRM: ['Chờ xác nhận', 'warn'], ACTIVE: ['Đang thực tập', 'ok'], PENDING_EVAL: ['Chờ đánh giá', 'info'],
    FINALIZED: ['Đã chốt', 'ok'], DROPPED: ['Bỏ dở', 'bad'], REJECTED: ['Bị từ chối', 'bad'],
  },
  wish: { PENDING: ['Chờ duyệt', 'warn'], APPROVED: ['Đã duyệt', 'ok'], REJECTED: ['Không được duyệt', 'mute'] },
  result: { PASS: ['Đạt', 'ok'], FAIL: ['Không đạt', 'bad'] },
  active: { 1: ['Hoạt động', 'ok'], 0: ['Đã khóa', 'bad'] },
};

export const SBadge = ({ kind, value }) => {
  const [label, tone] = LABELS[kind]?.[value] || [value ?? '—', 'mute'];
  return <span className={`badge ${tone}`}>{label}</span>;
};

export const ROLE_VN = { SCHOOL: 'Nhà trường', STUDENT: 'Sinh viên', COMPANY: 'Doanh nghiệp (HR)', MENTOR: 'Mentor', LECTURER: 'Giảng viên' };
export const JOB_TYPE = { INTERNSHIP: 'Thực tập', FULLTIME: 'Việc làm' };

// Chạy một thao tác, báo lỗi từ backend, rồi tải lại
export async function act(fn, reload, okMessage) {
  try {
    const r = await fn();
    if (okMessage !== false && (okMessage || r?.message)) alert(okMessage || r.message);
    reload?.();
    return r;
  } catch (e) {
    alert(e.message);
    return null;
  }
}

// Hỏi lý do bắt buộc; trả null nếu người dùng hủy
export function askReason(question) {
  const r = prompt(question);
  if (r === null) return null;
  if (!r.trim()) { alert('Bắt buộc nhập lý do'); return null; }
  return r.trim();
}

export function usePeriods() {
  return useFetch(schoolApi.periods);
}

// Chọn đợt; value = '' nghĩa là tất cả các đợt
export function PeriodSelect({ periods, value, onChange, allowAll = true }) {
  return (
    <select className="period-select" value={value} onChange={(e) => onChange(e.target.value)}>
      {allowAll && <option value="">Tất cả các đợt</option>}
      {periods?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const pct = (v) => (v == null ? '—' : `${(v * 100).toFixed(1).replace('.0', '')}%`);
export const num = (v, d = 2) => (v == null ? '—' : Number(v).toFixed(d).replace(/\.?0+$/, ''));
export const dateVN = (v) => (v ? String(v).slice(0, 10).split('-').reverse().join('/') : '—');

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map(([key, label]) => (
        <button key={key} role="tab" aria-selected={value === key}
          className={`tab ${value === key ? 'active' : ''}`} onClick={() => onChange(key)}>{label}</button>
      ))}
    </div>
  );
}
