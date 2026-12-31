import { useState } from 'react';
import { companyApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { TableWrap, fmtDate, fmtDateTime, run } from './common.jsx';

// Mentor: SV được giao kèm (FR-16) và xác nhận báo cáo tuần (FR-18, BR-13).
export default function MentorReportsPage() {
  const interns = useFetch(companyApi.mentorInterns);
  const reports = useFetch(companyApi.mentorReports);
  const [onlyPending, setOnlyPending] = useState(true);
  const [notes, setNotes] = useState({});

  const rows = (reports.data || []).filter((r) => !onlyPending || !r.mentor_confirmed);
  const confirm = (r) => run(() => companyApi.confirmReport(r.id, notes[r.id] || ''), () => {
    setNotes((prev) => ({ ...prev, [r.id]: '' })); reports.reload(); interns.reload();
  });

  const askRevision = (r) => {
    if (!(notes[r.id] || '').trim()) { alert('Nhập nội dung cần bổ sung vào ô ghi chú'); return; }
    run(() => companyApi.requestRevision(r.id, notes[r.id]), () => {
      setNotes({ ...notes, [r.id]: '' }); reports.reload(); interns.reload();
    });
  };

  return (
    <>
      <PageHeader title="Sinh viên tôi kèm" sub="Chỉ hiện sinh viên doanh nghiệp giao cho bạn" />
      <DataState loading={interns.loading} error={interns.error} empty={!interns.data?.length}>
        <TableWrap>
          <table className="table">
            <thead><tr><th>Sinh viên</th><th>MSSV</th><th>Liên hệ</th><th>Vị trí</th><th>Thời gian</th><th>Báo cáo</th><th>Chờ xác nhận</th></tr></thead>
            <tbody>
              {interns.data?.map((i) => (
                <tr key={i.id}>
                  <td>{i.student_name}</td><td>{i.student_code}</td>
                  <td>{i.email}{i.phone && <div className="muted">{i.phone}</div>}</td>
                  <td>{i.position || '—'}</td>
                  <td>{fmtDate(i.start_date)} → {fmtDate(i.end_date)}</td>
                  <td>{i.report_count}</td>
                  <td>{i.pending_count > 0 ? <span className="badge warn">{i.pending_count}</span> : '0'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </DataState>

      <div style={{ marginTop: 32 }}>
        <PageHeader title="Báo cáo tuần">
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" style={{ width: 'auto' }} checked={onlyPending} onChange={(e) => setOnlyPending(e.target.checked)} />
            Chỉ báo cáo chờ xác nhận
          </label>
        </PageHeader>
        <DataState loading={reports.loading} error={reports.error} empty={!rows.length}>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12 }}>
            {rows.map((r) => (
              <article key={r.id} className="card" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <strong>{r.student_name} – Tuần {r.week_no}</strong>
                  <span className="muted">Nộp {fmtDateTime(r.submitted_at)}</span>
                </div>
                <p style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{r.content}</p>
                {r.file_url && <a href={r.file_url} target="_blank" rel="noreferrer">Tệp đính kèm</a>}
                {r.lecturer_comment && <p className="muted" style={{ margin: 0, overflowWrap: 'anywhere' }}>GVHD: {r.lecturer_comment}</p>}
                {r.mentor_confirmed ? (
                  <div><span className="badge ok">Đã xác nhận</span>{r.mentor_note && <span className="muted"> – {r.mentor_note}</span>}</div>
                ) : (
                  <>
                  {!!r.needs_revision && <div><span className="badge warn">Đã yêu cầu bổ sung</span><span className="muted"> – {r.mentor_note}</span></div>}
                  <div className="row" style={{ alignItems: 'end' }}>
                    <label>Ghi chú (bắt buộc khi yêu cầu bổ sung)
                      <input maxLength="255" value={notes[r.id] || ''} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
                    </label>
                    <div className="row-actions"><button className="btn primary" onClick={() => confirm(r)}>Xác nhận</button>
                      <button className="btn ghost" onClick={() => askRevision(r)}>Yêu cầu bổ sung</button></div>
                  </div>
                  </>
                )}
              </article>
            ))}
          </div>
        </DataState>
      </div>
    </>
  );
}
