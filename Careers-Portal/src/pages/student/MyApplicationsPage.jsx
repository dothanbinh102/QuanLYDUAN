import { Link } from 'react-router-dom';
import { studentApi } from '../../api/index.js';
import { Badge, DataState, PageHeader, useFetch } from '../../components/ui.jsx';
import { ActionFeedback, jobType, localDate, useStudentAction } from './studentUi.jsx';

export default function MyApplicationsPage() {
  const { data, loading, error, reload } = useFetch(studentApi.applications);
  const action = useStudentAction();

  return <section className="student-stack">
    <PageHeader title="Đơn của tôi"><Link className="btn ghost" to="/student/internship">Thực tập của tôi</Link></PageHeader>
    <ActionFeedback action={action} />
    <DataState loading={loading} error={error} empty={!data?.length}>
      {data?.map((item) => <article key={item.id} className="card student-card">
        <div className="student-row"><h2>{item.title}</h2>
          <Badge value={item.job_type === 'FULLTIME' && item.status === 'ACCEPTED' ? 'HIRED' : item.status} />
        </div>
        <p className="muted">{item.company_name} · {jobType[item.job_type]} · Nộp ngày {localDate(item.created_at)}</p>
        {item.interview_at && <div className="student-stack">
          <p className="student-feedback"><strong>Lịch phỏng vấn</strong> {localDate(item.interview_at)} lúc {item.interview_at.slice(11, 16)} · {item.interview_mode === 'ONLINE' ? 'Trực tuyến' : 'Trực tiếp'}</p>
          {item.interview_location && <p className="student-text">{item.interview_location}</p>}
          {item.interview_note && <p className="student-text">{item.interview_note}</p>}
        </div>}
        <div className="student-row">
          {['SUBMITTED', 'REVIEWING', 'INTERVIEW'].includes(item.status) && <button className="btn ghost sm"
            disabled={action.busy} onClick={() => action.run(() => studentApi.withdraw(item.id), reload)}>Rút đơn</button>}
          {item.status === 'OFFERED' && <button className="btn primary sm" disabled={action.busy}
            onClick={() => {
              if (window.confirm('Xác nhận nhận vị trí này?')) action.run(() => studentApi.accept(item.id), reload);
            }}>{item.job_type === 'FULLTIME' ? 'Xác nhận nhận việc' : 'Xác nhận nơi thực tập'}</button>}
          {item.status === 'OFFERED' && <button className="btn ghost sm" disabled={action.busy}
            onClick={() => {
              // Trúng tuyển -> SV từ chối (docs/trang-thai.md mục 4); lý do không bắt buộc
              const reason = window.prompt('Từ chối offer này? Thao tác không hoàn tác được.\nLý do (có thể để trống):', '');
              if (reason !== null) action.run(() => studentApi.decline(item.id, reason.trim() || undefined), reload);
            }}>Từ chối offer</button>}
        </div>
      </article>)}
    </DataState>
  </section>;
}
