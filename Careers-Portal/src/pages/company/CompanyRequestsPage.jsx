import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { companyApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { SBadge, TableWrap, WORK_MODE, JOB_TYPE_LABEL, MAX_TEXT, fmtDate, run, scrollToForm } from './common.jsx';

const EMPTY = {
  title: '', jobType: 'INTERNSHIP', quantity: 1, workMode: 'ONSITE', location: '', deadline: '',
  benefits: '', description: '', requirements: '', contactPerson: '',
};
const toForm = (r) => ({
  title: r.title || '', jobType: r.job_type, quantity: r.quantity, workMode: r.work_mode || 'ONSITE',
  location: r.location || '', deadline: (r.deadline || '').slice(0, 10), benefits: r.benefits || '',
  description: r.description || '', requirements: r.requirements || '', contactPerson: r.contact_person || '',
});
const BLOCKED = {
  PENDING: 'Doanh nghiệp đang chờ nhà trường xác minh.', NEED_INFO: 'Nhà trường yêu cầu bổ sung hồ sơ doanh nghiệp.',
  REJECTED: 'Hồ sơ doanh nghiệp đã bị từ chối.', SUSPENDED: 'Doanh nghiệp đang bị tạm khóa.',
};
const EDITABLE = ['DRAFT', 'NEED_INFO'];

// FR-05: tạo, lưu nháp, gửi, sửa và gửi lại khi nhà trường yêu cầu bổ sung (docs/trang-thai.md mục 2)
export default function CompanyRequestsPage() {
  const { data, loading, error, reload } = useFetch(companyApi.jobRequests);
  const profile = useFetch(companyApi.profile);
  const [editing, setEditing] = useState(null); // { id, status, note } – id null là yêu cầu mới
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  // US-01 / BR-01: DN chưa xác minh không gửi được yêu cầu, chỉ lưu nháp
  const unverified = Boolean(profile.data && profile.data.verify_status !== 'VERIFIED');

  const start = (r) => {
    setEditing(r ? { id: r.id, status: r.status, note: r.review_note } : { id: null, status: 'DRAFT' });
    setForm(r ? toForm(r) : EMPTY);
  };
  // Lưu nháp chưa cần đủ trường; Gửi thì trình duyệt và backend cùng kiểm tra (BR-03)
  const save = async (draft) => {
    setBusy(true);
    const body = { ...form, draft };
    await run(() => (editing.id ? companyApi.updateJobRequest(editing.id, body) : companyApi.createJobRequest(body)),
      () => { setEditing(null); reload(); });
    setBusy(false);
  };

  return (
    <>
      <PageHeader title="Yêu cầu tuyển dụng" sub="Gửi nhà trường duyệt trước khi đăng">
        <button className="btn primary" onClick={() => start(null)}>+ Tạo yêu cầu</button>
      </PageHeader>
      {unverified && (
        <div className="error-list">
          {BLOCKED[profile.data.verify_status]} Nút Gửi tạm khóa, bạn vẫn lưu nháp được.{' '}
          <Link to="/company/profile" style={{ color: 'inherit', fontWeight: 600 }}>
            {profile.data.verify_status === 'NEED_INFO' ? 'Hoàn thiện hồ sơ doanh nghiệp' : 'Xem hồ sơ doanh nghiệp'}
          </Link>.
        </div>
      )}
      {editing && (
        <form key={editing.id ?? 'new'} ref={scrollToForm} className="card form" onSubmit={(e) => { e.preventDefault(); save(false); }}>
          {editing.status === 'NEED_INFO' && <p style={{ margin: 0 }}><strong>Nhà trường cần bổ sung:</strong> {editing.note}</p>}
          <div className="row">
            <label>Vị trí<input required maxLength="200" value={form.title} onChange={set('title')} /></label>
            <label>Loại cơ hội
              <select required value={form.jobType} onChange={set('jobType')}>
                <option value="INTERNSHIP">Thực tập</option>
                <option value="FULLTIME">Việc làm chính thức</option>
              </select>
            </label>
            <label>Số lượng<input type="number" min="1" max="9999" step="1" required value={form.quantity} onChange={set('quantity')} /></label>
          </div>
          <div className="row">
            <label>Hình thức
              <select required value={form.workMode} onChange={set('workMode')}>
                {Object.entries(WORK_MODE).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </label>
            <label>Địa điểm<input required maxLength="200" value={form.location} onChange={set('location')} /></label>
            <label>Hạn nộp<input type="date" required value={form.deadline} onChange={set('deadline')} /></label>
          </div>
          <label>Mô tả công việc<textarea rows="3" required maxLength={MAX_TEXT} value={form.description} onChange={set('description')} /></label>
          <label>Yêu cầu<textarea rows="3" required maxLength={MAX_TEXT} value={form.requirements} onChange={set('requirements')} /></label>
          <div className="row">
            <label>Phụ cấp<input required maxLength={MAX_TEXT} placeholder="Ví dụ: 3.000.000 đ/tháng hoặc Thỏa thuận" value={form.benefits} onChange={set('benefits')} /></label>
            <label>Người liên hệ<input required maxLength="200" placeholder="Họ tên, email hoặc số điện thoại" value={form.contactPerson} onChange={set('contactPerson')} /></label>
          </div>
          <div className="row-actions">
            <button className="btn primary" disabled={busy || unverified}
              title={unverified ? 'Cần nhà trường xác minh hồ sơ doanh nghiệp trước khi gửi (BR-01)' : undefined}>
              {editing.status === 'NEED_INFO' ? 'Gửi lại' : 'Gửi'}
            </button>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => save(true)}>{editing.status === 'NEED_INFO' ? 'Lưu, chưa gửi' : 'Lưu nháp'}</button>
            <button type="button" className="btn ghost" onClick={() => setEditing(null)}>Hủy</button>
          </div>
        </form>
      )}
      <DataState loading={loading} error={error} empty={!data?.length}>
        <TableWrap><table className="table">
          <thead><tr><th>Vị trí</th><th>Loại</th><th>SL</th><th>Hạn</th><th>Trạng thái</th><th>Ghi chú của trường</th><th /></tr></thead>
          <tbody>
            {data?.map((r) => (
              <Fragment key={r.id}>
                <tr>
                  <td>{r.title || <span className="muted">(Chưa đặt tên)</span>}</td>
                  <td>{JOB_TYPE_LABEL[r.job_type] || r.job_type}</td>
                  <td>{r.quantity}</td><td>{fmtDate(r.deadline)}</td>
                  <td><SBadge kind="request" value={r.status} /></td><td className="muted">{r.review_note}</td>
                  <td className="row-actions">
                    <button className="btn sm ghost" onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? 'Ẩn' : 'Xem'}</button>
                    {EDITABLE.includes(r.status) && <button className="btn sm primary" onClick={() => start(r)}>Sửa</button>}
                  </td>
                </tr>
                {open === r.id && (
                  <tr><td colSpan="7" style={{ whiteSpace: 'pre-wrap' }}>
                    {[['Loại cơ hội', JOB_TYPE_LABEL[r.job_type]], ['Mô tả', r.description], ['Yêu cầu', r.requirements],
                      ['Hình thức', WORK_MODE[r.work_mode]], ['Địa điểm', r.location], ['Phụ cấp', r.benefits],
                      ['Người liên hệ', r.contact_person]]
                      .map(([k, v]) => <div key={k}><strong>{k}:</strong> {v || '—'}</div>)}
                  </td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table></TableWrap>
      </DataState>
    </>
  );
}
