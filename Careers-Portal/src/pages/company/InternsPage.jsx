import { useState } from 'react';
import { companyApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { SBadge, TableWrap, fmtDate, run } from './common.jsx';

const EMPTY_MENTOR = { fullName: '', email: '', password: '' };

// "Thực tập sinh & mentor" (docs/man-hinh.md): SV đang thực tập tại DN, giao mentor (FR-16),
// tạo / khóa tài khoản mentor của chính DN (BR-20).
export default function InternsPage() {
  const interns = useFetch(companyApi.interns);
  const mentors = useFetch(companyApi.mentors);
  const [form, setForm] = useState(null);

  const activeMentors = (mentors.data || []).filter((m) => m.is_active);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const assign = (internId, mentorId) =>
    mentorId && run(() => companyApi.assignMentor(internId, Number(mentorId)), interns.reload);
  const createMentor = async (e) => {
    e.preventDefault();
    await run(() => companyApi.createMentor(form), () => { setForm(null); mentors.reload(); });
  };
  const toggle = (m) => {
    const msg = m.is_active
      ? `Khóa tài khoản ${m.full_name}? Mentor sẽ không đăng nhập được, dữ liệu giữ nguyên.`
      : `Mở khóa tài khoản ${m.full_name}?`;
    if (window.confirm(msg)) run(() => companyApi.setMentorActive(m.id, !m.is_active), mentors.reload);
  };

  return (
    <>
      <PageHeader title="Thực tập sinh & mentor" sub="Sinh viên đang thực tập tại doanh nghiệp và người kèm" />
      <DataState loading={interns.loading} error={interns.error} empty={!interns.data?.length}>
        <TableWrap>
          <table className="table">
            <thead><tr><th>Sinh viên</th><th>MSSV</th><th>Vị trí</th><th>Thời gian</th><th>Trạng thái</th><th>Mentor</th></tr></thead>
            <tbody>
              {interns.data?.map((i) => (
                <tr key={i.id}>
                  <td>{i.student_name}</td><td>{i.student_code}</td><td>{i.position || '—'}</td>
                  <td>{fmtDate(i.start_date)} → {fmtDate(i.end_date)}</td>
                  <td><SBadge kind="internship" value={i.status} /></td>
                  <td>
                    {i.status === 'ACTIVE' ? (
                      <select style={{ minWidth: 160 }} value={i.mentor_user_id || ''} onChange={(e) => assign(i.id, e.target.value)}>
                        <option value="" disabled>Chọn mentor…</option>
                        {i.mentor_user_id && !activeMentors.some((m) => m.id === i.mentor_user_id) && (
                          <option value={i.mentor_user_id} disabled>{i.mentor_name} (đã khóa)</option>
                        )}
                        {activeMentors.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
                      </select>
                    ) : (i.mentor_name || '—')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </DataState>

      <div style={{ marginTop: 32 }}>
        <PageHeader title="Tài khoản mentor">
          {!form && <button className="btn primary" onClick={() => setForm(EMPTY_MENTOR)}>+ Tạo tài khoản</button>}
        </PageHeader>
        {form && (
          <form className="card form" onSubmit={createMentor}>
            <div className="row">
              <label>Họ tên<input required maxLength="120" value={form.fullName} onChange={set('fullName')} /></label>
              <label>Email<input required type="email" maxLength="120" value={form.email} onChange={set('email')} /></label>
              <label>Mật khẩu tạm<input required type="password" minLength="8" maxLength="72" autoComplete="new-password" value={form.password} onChange={set('password')} /></label>
            </div>
            <p className="muted" style={{ margin: 0 }}>Gửi mật khẩu tạm cho mentor qua kênh riêng, không gửi kèm email tài khoản trong cùng tin nhắn.</p>
            <div className="row-actions">
              <button className="btn primary">Tạo</button>
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>Hủy</button>
            </div>
          </form>
        )}
        <DataState loading={mentors.loading} error={mentors.error} empty={!mentors.data?.length}>
          <TableWrap>
            <table className="table">
              <thead><tr><th>Họ tên</th><th>Email</th><th>Trạng thái</th><th /></tr></thead>
              <tbody>
                {mentors.data?.map((m) => (
                  <tr key={m.id}>
                    <td>{m.full_name}</td><td>{m.email}</td>
                    <td><span className={`badge ${m.is_active ? 'ok' : 'mute'}`}>{m.is_active ? 'Hoạt động' : 'Đã khóa'}</span></td>
                    <td className="row-actions">
                      <button className="btn sm ghost" onClick={() => toggle(m)}>{m.is_active ? 'Khóa' : 'Mở khóa'}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </DataState>
      </div>
    </>
  );
}
