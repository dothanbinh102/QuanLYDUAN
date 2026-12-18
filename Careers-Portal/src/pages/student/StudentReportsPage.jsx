import { studentApi } from '../../api/index.js';
import { Badge, DataState, PageHeader, useFetch } from '../../components/ui.jsx';
import { ActionFeedback, localDate, useStudentAction } from './studentUi.jsx';

export default function StudentReportsPage() {
  const state = useFetch(studentApi.reports);
  const action = useStudentAction();
  const submit = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    action.run(() => studentApi.submitReport({ ...data, weekNo: Number(data.weekNo) }),
      () => { form.reset(); state.reload(); });
  };

  return <section className="student-stack">
    <PageHeader title="Báo cáo tuần" />
    <DataState loading={state.loading} error={state.error} empty={!state.data}>
      <div className="student-stack">
        {state.data?.canSubmit ? <form className="card form" onSubmit={submit}>
          <h2>Nộp báo cáo</h2>
          <label>Tuần số<input name="weekNo" type="number" min="1" max={state.data.maxWeeks} required /></label>
          <label>Nội dung<textarea name="content" rows={5} required maxLength={12000} /></label>
          <label>Liên kết tài liệu đính kèm<input name="fileUrl" type="url" maxLength={255} /></label>
          <div><button className="btn primary" disabled={action.busy}>Nộp báo cáo tuần</button></div>
        </form> : <p className="muted">Bạn có thể nộp báo cáo khi kỳ thực tập đã bắt đầu và đang hoạt động.</p>}
        <ActionFeedback action={action} />
        <h2>Báo cáo đã nộp</h2>
        {!state.data?.reports.length && <div className="empty">Chưa có báo cáo tuần</div>}
        {state.data?.reports.map((report) => <article className="card student-card" key={report.id}>
          <div className="student-row">
            <h3>Tuần {report.week_no}</h3>
            <Badge value={report.is_late ? 'Nộp trễ' : 'Đúng hạn'} />
            <Badge value={report.mentor_confirmed ? 'Đã xác nhận' : 'Chờ mentor xác nhận'} />
          </div>
          <p className="muted">Ngày nộp {localDate(report.submitted_at)}</p>
          <p className="student-text">{report.content}</p>
          {report.mentor_note && <p className="student-text"><strong>Mentor</strong> {report.mentor_note}</p>}
          {report.lecturer_comment && <p className="student-text"><strong>GVHD</strong> {report.lecturer_comment}</p>}
        </article>)}
      </div>
    </DataState>
  </section>;
}
