import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { lecturerApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { MAX_TEXT, fmtDateTime, run } from '../company/common.jsx';

// FR-19: GVHD xem và nhận xét báo cáo tuần của SV mình (BR-16: SV của GVHD khác -> 403)
export default function LecturerReportsPage() {
  const { internshipId } = useParams();
  const students = useFetch(lecturerApi.students);
  const reports = useFetch(() => lecturerApi.reports(internshipId), [internshipId]);
  const [drafts, setDrafts] = useState({});
  const [editing, setEditing] = useState(null);

  const student = students.data?.find((s) => String(s.internship_id) === internshipId);
  const clearDraft = (id) => setDrafts((d) => { const next = { ...d }; delete next[id]; return next; });
  const save = (r) => run(() => lecturerApi.comment(r.id, drafts[r.id] ?? r.lecturer_comment ?? ''), () => {
    clearDraft(r.id); setEditing(null); reports.reload();
  });
  const cancelEdit = (id) => { clearDraft(id); setEditing(null); };

  return (
    <>
      <PageHeader
        title={student ? `Báo cáo tuần – ${student.student_name}` : 'Báo cáo tuần'}
        sub={student && `${student.student_code} · ${student.company_name}`}
      >
        <Link className="btn ghost" to="/lecturer">← Danh sách SV</Link>
      </PageHeader>
      <DataState loading={reports.loading} error={reports.error} empty={!reports.data?.length}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12 }}>
          {reports.data?.map((r) => {
            const open = editing === r.id || !r.lecturer_comment;
            return (
              <article key={r.id} className="card" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <strong>Tuần {r.week_no}</strong>
                  <span className="muted">{!!r.is_late && <span className="badge bad">Nộp trễ</span>} Nộp {fmtDateTime(r.submitted_at)}</span>
                </div>
                <p style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{r.content}</p>
                {r.file_url && <a href={r.file_url} target="_blank" rel="noreferrer">Tệp đính kèm</a>}
                <div>
                  {r.mentor_confirmed
                    ? <span className="badge ok">Mentor đã xác nhận</span>
                    : r.needs_revision ? <span className="badge warn">Mentor yêu cầu bổ sung</span>
                      : <span className="badge mute">Mentor chưa xác nhận</span>}
                  {r.mentor_note && <span className="muted"> – {r.mentor_note}</span>}
                </div>
                {open ? (
                  <>
                    <label>Nhận xét của GVHD
                      <textarea rows="3" maxLength={MAX_TEXT} value={drafts[r.id] ?? r.lecturer_comment ?? ''}
                        onChange={(e) => setDrafts({ ...drafts, [r.id]: e.target.value })} />
                    </label>
                    <div className="row-actions">
                      {r.lecturer_comment && <button className="btn ghost" onClick={() => cancelEdit(r.id)}>Hủy</button>}
                      <button className="btn primary" onClick={() => save(r)}>Lưu nhận xét</button>
                    </div>
                  </>
                ) : (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <p style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}><strong>Nhận xét:</strong> {r.lecturer_comment}</p>
                    <button className="btn sm ghost" onClick={() => setEditing(r.id)}>Sửa</button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </DataState>
    </>
  );
}
