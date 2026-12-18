import { Link } from 'react-router-dom';
import { studentApi } from '../../api/index.js';
import { Badge, DataState, PageHeader, useFetch } from '../../components/ui.jsx';
import { ActionFeedback, localDate, useStudentAction } from './studentUi.jsx';

const statuses = { PENDING_EVAL: 'Chờ đánh giá', FINALIZED: 'Đã chốt', DROPPED: 'Đã dừng' };

export default function StudentInternshipPage() {
  const internships = useFetch(studentApi.internships);
  const action = useStudentAction();
  const submit = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    action.run(() => studentApi.declareExternal(data), () => { form.reset(); internships.reload(); });
  };

  return <section className="student-stack">
    <PageHeader title="Thực tập của tôi"><Link className="btn ghost" to="/student/reports">Báo cáo tuần</Link></PageHeader>
    <DataState loading={internships.loading} error={internships.error} empty={!internships.data?.length}>
      <div className="student-stack">
        {internships.data?.map((item) => <article className="card student-card" key={item.id}>
          <div className="student-row"><h2>{item.company_name || 'Nơi thực tập'}</h2><Badge value={statuses[item.status] || item.status} /></div>
          <dl className="student-details">
            <div><dt>Đợt thực tập</dt><dd>{item.period_name || '—'}</dd></div>
            <div><dt>Vị trí</dt><dd>{item.position || '—'}</dd></div>
            <div><dt>Giảng viên hướng dẫn</dt><dd>{item.lecturer_name || 'Chưa phân công'}</dd></div>
            <div><dt>Thời gian</dt><dd>{localDate(item.start_date)} – {localDate(item.end_date)}</dd></div>
            <div><dt>Nguồn</dt><dd>{item.source === 'EXTERNAL' ? 'Ngoài hệ thống' : 'Qua THB Careers'}</dd></div>
            {item.status === 'FINALIZED' && <div><dt>Kết quả đã chốt</dt>
              <dd>{item.final_score ?? '—'} / 10 · {item.final_result === 'PASS' ? 'Đạt' : 'Không đạt'}</dd>
            </div>}
          </dl>
          {item.status_note && <p className="student-text">{item.status_note}</p>}
        </article>)}
      </div>
    </DataState>
    <form className="card form" onSubmit={submit}>
      <h2>Khai báo nơi thực tập ngoài hệ thống</h2>
      <div className="row">
        <label>Doanh nghiệp<input name="companyName" required maxLength={200} /></label>
        <label>Vị trí<input name="position" maxLength={200} /></label>
        <label>Ngày bắt đầu<input name="startDate" type="date" required /></label>
        <label>Ngày kết thúc<input name="endDate" type="date" required /></label>
      </div>
      <label>Liên kết giấy tiếp nhận<input name="proofUrl" type="url" required maxLength={255} /></label>
      <ActionFeedback action={action} />
      <div><button className="btn primary" disabled={action.busy}>Gửi Nhà trường xác nhận</button></div>
    </form>
  </section>;
}
