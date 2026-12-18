import { useEffect, useState } from 'react';

// Hook tải dữ liệu đơn giản: const { data, loading, error, reload } = useFetch(api.fn)
export function useFetch(fn, deps = []) {
  const [state, set] = useState({ data: null, loading: true, error: null });
  const load = () => {
    set((s) => ({ ...s, loading: true }));
    fn().then((data) => set({ data, loading: false, error: null }))
      .catch((e) => set({ data: null, loading: false, error: e.message }));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, deps);
  return { ...state, reload: load };
}

export const PageHeader = ({ title, sub, children }) => (
  <header className="page-head">
    <div><h1>{title}</h1>{sub && <p className="muted">{sub}</p>}</div>
    <div className="actions">{children}</div>
  </header>
);

const STATUS = {
  PENDING: ['Chờ duyệt', 'warn'], APPROVED: ['Đã duyệt', 'ok'], REJECTED: ['Từ chối', 'bad'],
  VERIFIED: ['Đã xác minh', 'ok'], SUBMITTED: ['Đã nộp', 'info'], REVIEWING: ['Đang xem', 'info'],
  INTERVIEW: ['Phỏng vấn', 'warn'], OFFERED: ['Được nhận', 'ok'], WITHDRAWN: ['Đã rút', 'mute'],
  ACCEPTED: ['Đã xác nhận', 'ok'], ACTIVE: ['Đang thực tập', 'ok'], PENDING_CONFIRM: ['Chờ xác nhận', 'warn'],
  // HIRED chỉ là nhãn hiển thị: CSDL lưu ACCEPTED + job_type FULLTIME (BR-17), không có mã HIRED
  DECLINED: ['SV từ chối', 'mute'], CLOSED: ['Đã đóng', 'mute'], HIRED: ['Đã nhận việc', 'ok'],
  COMPLETED: ['Hoàn thành', 'ok'], CANCELLED: ['Đã hủy', 'mute'],
};
export const Badge = ({ value }) => {
  const [label, tone] = STATUS[value] || [value, 'mute'];
  return <span className={`badge ${tone}`}>{label}</span>;
};

export function DataState({ loading, error, empty, children }) {
  if (loading) return <p className="muted">Đang tải…</p>;
  if (error) return <p className="error">{error}</p>;
  if (empty) return <div className="empty">Chưa có dữ liệu</div>;
  return children;
}

export const Todo = ({ title, owner }) => (
  <>
    <PageHeader title={title} />
    <div className="empty">Màn hình này {owner} đang làm.</div>
  </>
);
