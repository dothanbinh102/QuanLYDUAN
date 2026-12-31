import { useState } from 'react';
import { lecturerApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { SBadge, TableWrap, MAX_TEXT, fmtScore, run, scrollToForm } from '../company/common.jsx';

// FR-23: GVHD chấm báo cáo cuối cho SV mình (BR-16). Điểm tổng hợp và chốt do nhà trường (BR-14, BR-15).
export default function LecturerGradingPage() {
  const { data, loading, error, reload } = useFetch(lecturerApi.students);
  const [target, setTarget] = useState(null);
  const [form, setForm] = useState({ score: '', comment: '' });

  const open = (s) => {
    setTarget(s);
    setForm({ score: s.lecturer_score ?? '', comment: s.lecturer_comment ?? '' });
  };
  const submit = (e) => {
    e.preventDefault();
    run(() => lecturerApi.grade(target.internship_id, form), () => { setTarget(null); reload(); });
  };

  return (
    <>
      <PageHeader title="Chấm báo cáo cuối" sub="Điểm GVHD từ 0 đến 10; nhà trường tổng hợp với điểm doanh nghiệp và chốt kết quả" />
      {target && (
        <form key={target.internship_id} ref={scrollToForm} className="card form" onSubmit={submit}>
          <strong>{target.student_name} – {target.student_code}</strong>
          <div className="row">
            <label>Điểm báo cáo cuối (0–10)
              <input type="number" required min="0" max="10" step="0.25" value={form.score}
                onChange={(e) => setForm({ ...form, score: e.target.value })} />
            </label>
          </div>
          <label>Nhận xét
            <textarea rows="3" maxLength={MAX_TEXT} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} />
          </label>
          <div className="row-actions">
            <button className="btn primary">Lưu điểm</button>
            <button type="button" className="btn ghost" onClick={() => setTarget(null)}>Hủy</button>
          </div>
        </form>
      )}
      <DataState loading={loading} error={error} empty={!data?.length}>
        <TableWrap>
          <table className="table">
            <thead><tr><th>Sinh viên</th><th>MSSV</th><th>Nơi thực tập</th><th>Trạng thái</th><th>Điểm DN</th><th>Điểm GVHD</th><th>Tổng hợp</th><th /></tr></thead>
            <tbody>
              {data?.map((s) => (
                <tr key={s.internship_id}>
                  <td>{s.student_name}</td><td>{s.student_code}</td><td>{s.company_name}</td>
                  <td><SBadge kind="internship" value={s.status} /></td>
                  <td>{fmtScore(s.company_score)}</td>
                  <td>{fmtScore(s.lecturer_score)}</td>
                  <td>{s.status === 'FINALIZED' ? <strong>{fmtScore(s.final_score)}</strong>
                    : s.total_score != null ? <>{fmtScore(s.total_score)} <span className="muted">(tạm tính)</span></> : '—'}</td>
                  <td className="row-actions">
                    {['ACTIVE', 'PENDING_EVAL'].includes(s.status) // BR-15: đã chốt thì khóa điểm
                      ? <button className="btn sm ghost" onClick={() => open(s)}>{s.lecturer_score == null ? 'Chấm điểm' : 'Sửa điểm'}</button>
                      : s.status === 'FINALIZED' && <span className="muted">Đã khóa điểm</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </DataState>
    </>
  );
}
