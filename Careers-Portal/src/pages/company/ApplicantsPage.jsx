import { useState } from 'react';
import { companyApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState, Badge } from '../../components/ui.jsx';
import { TableWrap, JOB_TYPE_LABEL, appBadge, scrollToForm } from './common.jsx';

// Bước chuyển HR được làm, khớp HR_TRANSITIONS ở backend (docs/trang-thai.md mục 4).
// Mời phỏng vấn đi qua form đặt lịch (FR-11).
const NEXT = {
  SUBMITTED: [['REVIEWING', 'Chuyển sang đang xét']],
  REVIEWING: [['OFFERED', 'Trúng tuyển'], ['REJECTED', 'Không đạt']],
  INTERVIEW: [['OFFERED', 'Trúng tuyển'], ['REJECTED', 'Không đạt']],
};
const CAN_SCHEDULE = ['REVIEWING', 'INTERVIEW'];
const CV_LINK_MS = 14 * 60 * 1000; // link ký hết hạn sau 15 phút (NFR-02): hiện lại nút Xem CV trước đó
const EMPTY_SLOT = { scheduledAt: '', mode: 'ONLINE', location: '', note: '' };

export default function ApplicantsPage() {
  const { data, loading, error, reload } = useFetch(companyApi.applicants);
  const [slotFor, setSlotFor] = useState(null); // đơn đang mở form đặt lịch
  const [busy, setBusy] = useState(false);
  const [slot, setSlot] = useState(EMPTY_SLOT);
  const [cv, setCv] = useState({}); // id đơn -> link tải CV

  const setStatus = async (a, s) => {
    // Kết quả là bước không quay lại được (docs/trang-thai.md mục 4) và SV nhận thông báo ngay
    const label = NEXT[a.status].find(([v]) => v === s)[1];
    if (s !== 'REVIEWING' && !window.confirm(`Gửi kết quả "${label}" cho ${a.student_name}? Không đổi lại được.`)) return;
    try { await companyApi.setStatus(a.id, s); reload(); } catch (err) { alert(err.message); }
  };
  // FR-10: CV bản nộp kèm đơn, chỉ DN nhận đơn mở được (BR-16)
  const getCv = async (id) => {
    try { const link = await companyApi.cvLink(id); setCv((c) => ({ ...c, [id]: link }));
      setTimeout(() => setCv((c) => ({ ...c, [id]: undefined })), CV_LINK_MS); } catch (err) { alert(err.message); }
  };
  const openSchedule = (a) => { setSlotFor(a); setSlot(EMPTY_SLOT); };
  const submitSchedule = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await companyApi.schedule(slotFor.id, slot); setSlotFor(null); reload(); } catch (err) { alert(err.message); }
    setBusy(false);
  };
  const set = (k) => (e) => setSlot({ ...slot, [k]: e.target.value });

  return (
    <>
      <PageHeader title="Ứng viên" />
      {slotFor && (
        <form key={slotFor.id} ref={scrollToForm} className="card form" onSubmit={submitSchedule}>
          <strong>Mời phỏng vấn: {slotFor.student_name} – {slotFor.title}</strong>
          <div className="row">
            <label>Thời gian<input type="datetime-local" required value={slot.scheduledAt} onChange={set('scheduledAt')} /></label>
            <label>Hình thức
              <select value={slot.mode} onChange={set('mode')}>
                <option value="ONLINE">Trực tuyến</option>
                <option value="OFFLINE">Trực tiếp</option>
              </select>
            </label>
            <label>Địa điểm hoặc link<input maxLength="255" value={slot.location} onChange={set('location')} /></label>
          </div>
          <label>Ghi chú<input maxLength="255" value={slot.note} onChange={set('note')} /></label>
          <div className="row-actions">
            <button className="btn primary" disabled={busy}>Đặt lịch</button>
            <button type="button" className="btn ghost" onClick={() => setSlotFor(null)}>Hủy</button>
          </div>
        </form>
      )}
      <DataState loading={loading} error={error} empty={!data?.length}>
        <TableWrap><table className="table">
          <thead><tr><th>Sinh viên</th><th>MSSV</th><th>Vị trí</th><th>Hồ sơ</th><th>Trạng thái</th><th /></tr></thead>
          <tbody>
            {data?.map((a) => (
              <tr key={a.id}>
                <td>{a.student_name}</td><td>{a.student_code}</td>
                <td>{a.title}<div className="muted" style={{ fontSize: 12 }}>{JOB_TYPE_LABEL[a.job_type] || ''}</div></td>
                <td>
                  {!a.cv_url ? <span className="muted">Không có CV</span>
                    : cv[a.id] ? <a href={cv[a.id]}>Tải CV (15 phút)</a>
                      : <button className="btn sm ghost" onClick={() => getCv(a.id)}>Xem CV</button>}
                  {(a.cover_letter || a.skills) && (
                    <details><summary>Chi tiết</summary>
                      {a.skills && <p style={{ whiteSpace: 'pre-wrap' }}><strong>Kỹ năng:</strong> {a.skills}</p>}
                      {a.cover_letter && <p style={{ whiteSpace: 'pre-wrap' }}><strong>Thư:</strong> {a.cover_letter}</p>}
                    </details>
                  )}
                </td>
                <td><Badge value={appBadge(a.status, a.job_type)} /></td>
                <td className="row-actions">
                  {CAN_SCHEDULE.includes(a.status) && (
                    <button className="btn ghost" onClick={() => openSchedule(a)}>Mời phỏng vấn</button>
                  )}
                  {NEXT[a.status] && (
                    <select value="" onChange={(e) => e.target.value && setStatus(a, e.target.value)}>
                      <option value="">Cập nhật…</option>
                      {NEXT[a.status].map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                    </select>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table></TableWrap>
      </DataState>
    </>
  );
}
