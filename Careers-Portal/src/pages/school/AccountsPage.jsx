// Quản lý tài khoản (BR-20): tạo tài khoản GVHD, khóa / mở khóa mọi tài khoản
import { useState } from 'react';
import { schoolApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { SBadge, act, askReason, ROLE_VN } from './common.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

const EMPTY = { fullName: '', email: '', lecturerCode: '', department: '', maxStudents: '', password: '' };

export default function AccountsPage() {
  const { user } = useAuth();
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  const { data, loading, error, reload } = useFetch(
    () => schoolApi.accounts({ role: role || undefined, q: q || undefined }), [role, q]);
  const [form, setForm] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (await act(() => schoolApi.createLecturer(form), reload)) setForm(null);
  };
  const toggle = (u) => {
    if (u.is_active) {
      const reason = askReason(`Khóa tài khoản ${u.email}? Người này sẽ không đăng nhập được, dữ liệu giữ nguyên. Lý do:`);
      if (reason) act(() => schoolApi.setAccountActive(u.id, false, reason), reload, false);
    } else if (confirm(`Mở khóa tài khoản ${u.email}?`)) {
      act(() => schoolApi.setAccountActive(u.id, true), reload, false);
    }
  };

  return (
    <>
      <PageHeader title="Tài khoản" sub="Sinh viên được tạo khi nhập danh sách; HR được kích hoạt khi doanh nghiệp được xác minh">
        <button className="btn primary" onClick={() => setForm(EMPTY)}>+ Tài khoản GVHD</button>
      </PageHeader>
      {form && (
        <form className="card form" onSubmit={submit}>
          <div className="row">
            <label>Họ tên<input required value={form.fullName} onChange={set('fullName')} /></label>
            <label>Email<input type="email" required value={form.email} onChange={set('email')} /></label>
            <label>Mã GV<input required pattern="[A-Za-z0-9]{2,20}" value={form.lecturerCode} onChange={set('lecturerCode')} /></label>
          </div>
          <div className="row">
            <label>Bộ môn<input value={form.department} onChange={set('department')} /></label>
            <label>Hạn mức SV (trống = mặc định)<input type="number" min="0" value={form.maxStudents} onChange={set('maxStudents')} /></label>
            <label>Mật khẩu ban đầu<input type="text" required minLength="6" value={form.password} onChange={set('password')} /></label>
          </div>
          <div className="row-actions">
            <button className="btn primary">Tạo tài khoản</button>
            <button type="button" className="btn ghost" onClick={() => setForm(null)}>Hủy</button>
          </div>
        </form>
      )}
      <div className="toolbar">
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">Mọi vai trò</option>
          {Object.entries(ROLE_VN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input placeholder="Tìm email, họ tên" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <DataState loading={loading} error={error} empty={!data?.length}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Doanh nghiệp</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {data?.map((u) => (
                <tr key={u.id}>
                  <td>{u.full_name}</td><td className="mono">{u.email}</td><td>{ROLE_VN[u.role]}</td>
                  <td>{u.company_name || '—'}</td>
                  <td><SBadge kind="active" value={u.is_active} /></td>
                  <td className="actions">
                    {u.id !== user.id && <button className="btn sm ghost" onClick={() => toggle(u)}>{u.is_active ? 'Khóa' : 'Mở khóa'}</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataState>
    </>
  );
}
