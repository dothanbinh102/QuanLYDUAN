import { useState } from 'react';
import { studentApi } from '../../api/index.js';
import { Badge, DataState, PageHeader, useFetch } from '../../components/ui.jsx';
import { ActionFeedback, localDate, useStudentAction } from './studentUi.jsx';

function ReportForm({ report, maxWeeks, busy, onSubmit, onCancel }) {
  return <form className={report ? 'form' : 'card form'} onSubmit={onSubmit}>
    {report ? <input type="hidden" name="weekNo" value={report.week_no} /> :
      <>
        <h2>Nộp báo cáo</h2>
        <label>Tuần số<input name="weekNo" type="number" min="1" max={maxWeeks} required /></label>
      </>}
    <label>Nội dung<textarea name="content" rows={5} required maxLength={12000} defaultValue={report?.content} /></label>
    <label>Liên kết tài liệu đính kèm<input name="fileUrl" type="url" maxLength={255} defaultValue={report?.file_url || ''} /></label>
    <div className="student-row">
      <button className="btn primary" disabled={busy}>{report ? 'Gửi bản bổ sung' : 'Nộp báo cáo tuần'}</button>
      {report && <button className="btn ghost" type="button" disabled={busy} onClick={onCancel}>Hủy</button>}
    </div>
  </form>;
}

export default function StudentReportsPage() {
  const state = useFetch(studentApi.reports);
  const action = useStudentAction();
  const [revising, setRevising] = useState(null);
  const submit = (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    action.run(() => studentApi.submitReport({ ...data, weekNo: Number(data.weekNo) }), () => {
      form.reset();
      setRevising(null);
      state.reload();
    });
  };

  return <section className="student-stack">
    <PageHeader title="Báo cáo tuần" />
    <ActionFeedback action={action} />
    <DataState loading={state.loading} error={state.error} empty={!state.data}>
      <div className="student-stack">
        {state.data?.canSubmit ? <ReportForm maxWeeks={state.data.maxWeeks} busy={action.busy} onSubmit={submit} /> :
          <p className="muted">Bạn có thể nộp báo cáo mới khi kỳ thực tập đã bắt đầu và đang hoạt động.</p>}
        <h2>Báo cáo đã nộp</h2>
        {!state.data?.reports.length && <div className="empty">Chưa có báo cáo tuần</div>}
        {state.data?.reports.map((report) => <article className="card student-card" key={report.id}>
          <div className="student-row">
            <h3>Tuần {report.week_no}</h3>
            <Badge value={report.is_late ? 'Nộp trễ' : 'Đúng hạn'} />
            <Badge value={report.mentor_confirmed ? 'Đã xác nhận' :
              report.needs_revision ? 'Cần bổ sung' : 'Chờ mentor xác nhận'} />
          </div>
          <p className="muted">Ngày nộp {localDate(report.submitted_at)}</p>
          {report.mentor_note && <p className="student-text"><strong>Mentor</strong> {report.mentor_note}</p>}
          {report.lecturer_comment && <p className="student-text"><strong>GVHD</strong> {report.lecturer_comment}</p>}
          {revising === report.id && report.needs_revision && !report.mentor_confirmed ? (
            <ReportForm report={report} busy={action.busy} onSubmit={submit} onCancel={() => setRevising(null)} />
          ) : (
            <>
              <p className="student-text">{report.content}</p>
              {state.data.canRevise && !!report.needs_revision && !report.mentor_confirmed && (
                <div><button className="btn ghost" disabled={action.busy} onClick={() => setRevising(report.id)}>Bổ sung báo cáo</button></div>
              )}
            </>
          )}
        </article>)}
      </div>
    </DataState>
  </section>;
}
