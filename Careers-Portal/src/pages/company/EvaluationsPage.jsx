import { useState } from 'react';
import { companyApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { SBadge, TableWrap, MAX_TEXT, fmtDate, fmtScore, run, scrollToForm } from './common.jsx';

// FR-22: phiếu đánh giá cuối kỳ của doanh nghiệp, nộp 1 lần cho mỗi SV.
// Chấm từng tiêu chí 0–10 (danh sách lấy từ backend), điểm phiếu là trung bình cộng.
const EMPTY = { scores: {}, comment: '' };

export default function EvaluationsPage() {
  const { data, loading, error, reload } = useFetch(companyApi.interns);
  const [target, setTarget] = useState(null);
  const criteria = useFetch(companyApi.evaluationCriteria);
  const [form, setForm] = useState(EMPTY);
  const list = criteria.data || [];
  const filled = list.filter((c) => (form.scores[c.key] ?? '') !== '');
  const average = list.length && filled.length === list.length
    ? list.reduce((sum, c) => sum + Number(form.scores[c.key]), 0) / list.length : null;
  const rows = (data || []).filter((i) => ['ACTIVE', 'PENDING_EVAL', 'FINALIZED'].includes(i.status));

  const open = (i) => { setTarget(i); setForm(EMPTY); };
  const submit = async (e) => {
    e.preventDefault();
    if (!window.confirm(`Phiếu đánh giá chỉ nộp được 1 lần. Nộp điểm ${fmtScore(average)} cho ${target.student_name}?`)) return;
    await run(() => companyApi.evaluate(target.id, form), () => { setTarget(null); reload(); });
  };

  return (
    <>
      <PageHeader title="Phiếu đánh giá" sub="Đánh giá cuối kỳ theo mẫu của Khoa, mỗi sinh viên nộp 1 lần" />
      {target && (
        <form key={target.id} ref={scrollToForm} className="card form" onSubmit={submit}>
          <strong>{target.student_name} – {target.student_code}</strong>
          <div className="row">
            {list.map((c) => (
              <label key={c.key}>{c.label} (0–10)
                <input type="number" required min="0" max="10" step="0.25" value={form.scores[c.key] ?? ''}
                  onChange={(e) => setForm({ ...form, scores: { ...form.scores, [c.key]: e.target.value } })} />
              </label>
            ))}
          </div>
          {criteria.error && <p className="error">{criteria.error}</p>}
          <div>Điểm phiếu (trung bình cộng): <strong>{fmtScore(average)}</strong></div>
          <label>Nhận xét
            <textarea rows="4" required maxLength={MAX_TEXT} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} />
          </label>
          <div className="row-actions">
            <button className="btn primary" disabled={!list.length}>Nộp phiếu</button>
            <button type="button" className="btn ghost" onClick={() => setTarget(null)}>Hủy</button>
          </div>
        </form>
      )}
      <DataState loading={loading} error={error} empty={!rows.length}>
        <TableWrap>
          <table className="table">
            <thead><tr><th>Sinh viên</th><th>MSSV</th><th>Vị trí</th><th>Kết thúc</th><th>Trạng thái</th><th>Điểm DN</th><th /></tr></thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id}>
                  <td>{i.student_name}</td><td>{i.student_code}</td><td>{i.position || '—'}</td>
                  <td>{fmtDate(i.end_date)}</td><td><SBadge kind="internship" value={i.status} /></td>
                  <td>{fmtScore(i.company_score)}
                    {i.company_score != null && (
                      <details><summary>Chi tiết</summary>
                        {i.company_criteria?.map((c) => <div key={c.key}>{c.label}: {fmtScore(c.score)}</div>)}
                        <div>{i.company_comment}</div>
                      </details>
                    )}
                  </td>
                  <td className="row-actions">
                    {i.company_score != null ? <span className="muted">Đã nộp {fmtDate(i.evaluated_at)}</span>
                      : i.status !== 'FINALIZED' && <button className="btn sm primary" onClick={() => open(i)}>Đánh giá</button>}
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
