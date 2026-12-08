import { useState } from 'react';
import { companyApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState, Badge } from '../../components/ui.jsx';

// BR-03: các trường bắt buộc mà CSDL hiện có cột
const EMPTY = { title: '', jobType: 'INTERNSHIP', quantity: 1, location: '', deadline: '', benefits: '', requirements: '' };

export default function CompanyRequestsPage() {
  const { data, loading, error, reload } = useFetch(companyApi.jobRequests);
  const [form, setForm] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try { await companyApi.createJobRequest(form); setForm(null); reload(); } catch (err) { alert(err.message); }
  };

  return (
    <>
      <PageHeader title="Yêu cầu tuyển dụng" sub="Gửi nhà trường duyệt trước khi đăng">
        <button className="btn primary" onClick={() => setForm(EMPTY)}>+ Gửi yêu cầu</button>
      </PageHeader>
      {form && (
        <form className="card form" onSubmit={submit}>
          <div className="row">
            <label>Vị trí<input required maxLength="200" value={form.title} onChange={set('title')} /></label>
            <label>Loại cơ hội
              <select required value={form.jobType} onChange={set('jobType')}>
                <option value="INTERNSHIP">Thực tập</option>
                <option value="FULLTIME">Việc làm chính thức</option>
              </select>
            </label>
          </div>
          <div className="row">
            <label>Số lượng<input type="number" min="1" step="1" required value={form.quantity} onChange={set('quantity')} /></label>
            <label>Địa điểm<input required maxLength="200" value={form.location} onChange={set('location')} /></label>
            <label>Hạn nộp<input type="date" required value={form.deadline} onChange={set('deadline')} /></label>
          </div>
          <label>Phụ cấp<input required placeholder="Ví dụ: 3.000.000 đ/tháng hoặc Thỏa thuận" value={form.benefits} onChange={set('benefits')} /></label>
          <label>Yêu cầu<textarea rows="3" required value={form.requirements} onChange={set('requirements')} /></label>
          <div className="row-actions">
            <button className="btn primary">Gửi</button>
            <button type="button" className="btn ghost" onClick={() => setForm(null)}>Hủy</button>
          </div>
        </form>
      )}
      <DataState loading={loading} error={error} empty={!data?.length}>
        <table className="table">
          <thead><tr><th>Vị trí</th><th>SL</th><th>Hạn</th><th>Trạng thái</th><th>Ghi chú</th></tr></thead>
          <tbody>
            {data?.map((r) => (
              <tr key={r.id}><td>{r.title}</td><td>{r.quantity}</td><td>{r.deadline}</td>
                <td><Badge value={r.status} /></td><td className="muted">{r.review_note}</td></tr>
            ))}
          </tbody>
        </table>
      </DataState>
    </>
  );
}
