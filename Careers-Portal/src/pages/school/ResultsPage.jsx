// FR-24: Bảng điểm, chốt / mở khóa kết quả có lý do (BR-14, BR-15)
import { useState } from 'react';
import { schoolApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { SBadge, act, askReason, num, PeriodSelect, usePeriods, downloadBlob, dateVN } from './common.jsx';

export default function ResultsPage() {
  const periods = usePeriods();
  const [periodId, setPeriodId] = useState('');
  const { data, loading, error, reload } = useFetch(() => schoolApi.results(periodId || undefined), [periodId]);
  const [history, setHistory] = useState(null);

  const finalize = (r) => confirm(`Chốt kết quả của ${r.student_name}? Sau khi chốt, mọi thay đổi bị khóa.`) &&
    act(() => schoolApi.finalize(r.id), reload);
  const unlock = (r) => {
    const reason = askReason(`Mở khóa kết quả của ${r.student_name} – lý do (ghi nhật ký):`);
    if (reason) act(() => schoolApi.unlock(r.id, reason), reload, false);
  };
  const showHistory = async (r) => {
    try { setHistory({ name: r.student_name, rows: await schoolApi.auditLogs({ entity: 'internship', entityId: r.id }) }); }
    catch (e) { alert(e.message); }
  };
  const exportCsv = async () => {
    try { downloadBlob(await schoolApi.exportCsv('results', { periodId: periodId || undefined }), 'ket-qua-thuc-tap.csv'); }
    catch (e) { alert(e.message); }
  };
  const w = data?.weights;

  return (
    <>
      <PageHeader title="Chốt kết quả"
        sub={w ? `Điểm = DN × ${w.company}% + GVHD × ${w.lecturer}%; Đạt khi điểm ≥ ${w.pass}` : 'Bảng điểm thực tập'}>
        <div className="toolbar" style={{ margin: 0 }}>
          <PeriodSelect periods={periods.data} value={periodId} onChange={setPeriodId} />
          <button className="btn ghost" onClick={exportCsv}>Xuất Excel</button>
        </div>
      </PageHeader>
      {history && (
        <div className="card section">
          <div className="page-head" style={{ marginBottom: 8 }}>
            <h2>Nhật ký – {history.name}</h2>
            <button className="btn sm ghost" onClick={() => setHistory(null)}>Đóng</button>
          </div>
          {history.rows.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Thời điểm</th><th>Người làm</th><th>Hành động</th><th>Lý do</th></tr></thead>
                <tbody>{history.rows.map((l) => (
                  <tr key={l.id}><td className="mono">{dateVN(l.created_at)} {String(l.created_at).slice(11, 16)}</td>
                    <td>{l.actor_name || 'Hệ thống'}</td><td className="mono">{l.action}</td><td>{l.reason || '—'}</td></tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="note">Chưa có thao tác nào.</p>}
        </div>
      )}
      <DataState loading={loading} error={error} empty={!data?.rows?.length}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Sinh viên</th><th>Doanh nghiệp</th><th>GVHD</th><th>Điểm DN</th><th>Điểm GVHD</th><th>Điểm tổng</th><th>Kết quả</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {data?.rows.map((r) => {
                const missing = [r.company_score == null && 'phiếu DN', r.lecturer_score == null && 'điểm GVHD'].filter(Boolean);
                return (
                  <tr key={r.id}>
                    <td>{r.student_name}<div className="note mono">{r.student_code}</div></td>
                    <td>{r.company_name}</td><td>{r.lecturer_name || '—'}</td>
                    <td className="mono">{num(r.company_score)}</td>
                    <td className="mono">{num(r.lecturer_score)}</td>
                    <td className="mono">{r.status === 'FINALIZED' ? num(r.final_score) : <span className="note">{num(r.preview_score)}</span>}</td>
                    <td>{r.final_result ? <SBadge kind="result" value={r.final_result} /> : '—'}</td>
                    <td><SBadge kind="internship" value={r.status} />
                      {r.status === 'PENDING_EVAL' && missing.length > 0 && <div className="note warn-text">Thiếu {missing.join(', ')}</div>}</td>
                    <td className="actions">
                      {r.status === 'PENDING_EVAL' && <button className="btn sm primary" disabled={missing.length > 0}
                        title={missing.length ? `Thiếu ${missing.join(', ')}` : ''} onClick={() => finalize(r)}>Chốt</button>}
                      {r.status === 'FINALIZED' && <button className="btn sm ghost" onClick={() => unlock(r)}>Mở khóa</button>}
                      <button className="btn sm ghost" onClick={() => showHistory(r)}>Nhật ký</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </DataState>
    </>
  );
}
