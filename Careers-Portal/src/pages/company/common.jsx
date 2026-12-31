// Phần dùng chung cho màn hình Doanh nghiệp (HR, mentor) và GVHD – của Toàn.
// Không sửa components/ui.jsx (phần chung của Hiếu); nhãn riêng để ở đây.

import './company.css';

// Nhãn trạng thái theo từng đối tượng, dùng lại của màn hình Nhà trường để hai bên hiện giống nhau
export { SBadge } from '../school/common.jsx';

// Bảng cuộn ngang trên màn hình hẹp (NFR-04, từ 360 px).
// width 0 + minWidth 100%: bảng không đẩy rộng cột lưới của layout chung, chỉ cuộn bên trong.
export const TableWrap = ({ children }) => (
  <div className="dn-table" style={{ overflowX: 'auto', width: 0, minWidth: '100%' }}>{children}</div>
);

export const WORK_MODE = { ONSITE: 'Tại văn phòng', HYBRID: 'Kết hợp', REMOTE: 'Từ xa' };
export const MODE_LABEL = { ONLINE: 'Trực tuyến', OFFLINE: 'Trực tiếp' };
export const JOB_TYPE_LABEL = { INTERNSHIP: 'Thực tập', FULLTIME: 'Việc làm chính thức' };
// BR-17 / FR-26: đơn ACCEPTED của cơ hội Việc làm hiển thị "Đã nhận việc" (HIRED)
export const appBadge = (status, jobType) => (status === 'ACCEPTED' && jobType === 'FULLTIME' ? 'HIRED' : status);

// MySQL trả chuỗi YYYY-MM-DD HH:mm:ss -> hiển thị DD/MM/YYYY như màn hình Nhà trường
export const fmtDate = (v) => (v ? String(v).slice(0, 10).split('-').reverse().join('/') : '—');
export const fmtDateTime = (v) => (v ? `${String(v).slice(11, 16)} ${fmtDate(v)}` : '—');
export const fmtScore = (v) => (v == null ? '—' : Number(v).toFixed(2).replace(/\.?0+$/, ''));

// Form mở ở đầu trang: cuộn tới để người dùng bấm nút ở cuối bảng vẫn thấy
export const scrollToForm = (el) => el?.scrollIntoView({ block: 'nearest' });
export const MAX_TEXT = 5000; // khớp giới hạn ở backend

// Gọi API, báo lỗi bằng alert, trả về true nếu thành công
export async function run(fn, done) {
  try { await fn(); if (done) done(); return true; } catch (e) { alert(e.message); return false; }
}
