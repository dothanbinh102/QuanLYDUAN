import { useState } from 'react';
import { Link } from 'react-router-dom';
import { studentApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { ActionFeedback, jobType, localDate, useStudentAction } from './studentUi.jsx';

export default function JobListPage() {
  const [filters, setFilters] = useState({ q: '', type: '' });
  const [selected, setSelected] = useState(null);
  const [applied, setApplied] = useState([]);
  const action = useStudentAction();
  const { data, loading, error } = useFetch(() => studentApi.posts(filters), [filters]);
  const post = data?.find((item) => item.id === selected);

  return <section className="student-stack">
    <PageHeader title="Việc làm & thực tập"><Link className="btn ghost" to="/student/applications">Đơn của tôi</Link></PageHeader>
    <form className="card student-filter" onSubmit={(event) => {
      event.preventDefault();
      setSelected(null);
      setFilters(Object.fromEntries(new FormData(event.currentTarget)));
    }}>
      <label>Tìm vị trí hoặc doanh nghiệp<input name="q" type="search" maxLength={200} placeholder="Ví dụ ReactJS" /></label>
      <label>Loại vị trí<select name="type"><option value="">Tất cả</option>
        {Object.entries(jobType).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <button className="btn primary">Tìm kiếm</button>
    </form>
    <ActionFeedback action={action} />
    {post && <form className="card form" key={post.id} onSubmit={(event) => {
      event.preventDefault();
      const note = new FormData(event.currentTarget).get('coverLetter');
      action.run(() => studentApi.apply(post.id, note), () => {
        setApplied((previous) => [...previous, post.id]);
        setSelected(null);
      });
    }}>
      <h2>Ứng tuyển {post.title}</h2>
      <label>Thư ứng tuyển<textarea autoFocus name="coverLetter" rows={4} maxLength={8000} /></label>
      <p className="muted student-feedback">CV đã tải lên trong hồ sơ sẽ được gửi cùng đơn.</p>
      <div className="student-row">
        <button className="btn primary" disabled={action.busy}>Nộp đơn</button>
        <button type="button" className="btn ghost" onClick={() => setSelected(null)}>Hủy</button>
      </div>
    </form>}
    <DataState loading={loading} error={error} empty={!data?.length}>
      <div className="grid student-results">
        {data?.map((item) => <article className="card student-card" key={item.id}>
          <span className="muted">{item.company_name} · {jobType[item.job_type]}</span>
          <h2>{item.title}</h2>
          <p className="muted">{item.location || 'Chưa ghi địa điểm'} · {item.quantity} vị trí · Hạn {localDate(item.deadline)}</p>
          <details><summary>Chi tiết vị trí</summary>
            {item.content && <p className="student-text">{item.content}</p>}
            <p className="student-text"><strong>Yêu cầu</strong> {item.requirements || '—'}</p>
            <p className="student-text"><strong>Quyền lợi</strong> {item.benefits || '—'}</p>
          </details>
          <div><button className="btn primary sm" disabled={Boolean(item.applied) || applied.includes(item.id) || action.busy}
            onClick={() => setSelected(item.id)}>
            {item.applied || applied.includes(item.id) ? 'Đã nộp đơn' : 'Ứng tuyển'}
          </button></div>
        </article>)}
      </div>
    </DataState>
  </section>;
}
