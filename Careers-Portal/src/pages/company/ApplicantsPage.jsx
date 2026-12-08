import { useState } from 'react';
import { companyApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState, Badge } from '../../components/ui.jsx';

// Bước chuyển HR được làm, khớp HR_TRANSITIONS ở backend (docs/trang-thai.md mục 4).
// Mời phỏng vấn đi qua form đặt lịch (FR-11).
const NEXT = {
  SUBMITTED: [['REVIEWING', 'Chuyển sang đang xét']],
  REVIEWING: [['OFFERED', 'Trúng tuyển'], ['REJECTED', 'Không đạt']],
  INTERVIEW: [['OFFERED', 'Trúng tuyển'], ['REJECTED', 'Không đạt']],
};
const CAN_SCHEDULE = ['REVIEWING', 'INTERVIEW'];
const EMPTY_SLOT = { scheduledAt: '', mode: 'ONLINE', location: '', note: '' };

export default function ApplicantsPage() {
  const { data, loading, error, reload } = useFetch(companyApi.applicants);
  const [slotFor, setSlotFor] = useState(null); // id đơn đang mở form đặt lịch
  const [slot, setSlot] = useState(EMPTY_SLOT);

  const setStatus = async (id, s) => {
    try { await companyApi.setStatus(id, s); reload(); } catch (err) { alert(err.message); }
  };
  const openSchedule = (id) => { setSlotFor(id); setSlot(EMPTY_SLOT); };
  const submitSchedule = async (e) => {
    e.preventDefault();
    try { await companyApi.schedule(slotFor, slot); setSlotFor(null); reload(); } catch (err) { alert(err.message); }
  };
  const set = (k) => (e) => setSlot({ ...slot, [k]: e.target.value });

  return (
    <>
      <PageHeader title="Ứng viên" />
      {slotFor && (
        <form className="card form" onSubmit={submitSchedule}>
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
            <button className="btn primary">Đặt lịch</button>
            <button type="button" className="btn ghost" onClick={() => setSlotFor(null)}>Hủy</button>
          </div>
        </form>
      )}
      <DataState loading={loading} error={error} empty={!data?.length}>
        <table className="table">
          <thead><tr><th>Sinh viên</th><th>MSSV</th><th>Vị trí</th><th>Trạng thái</th><th /></tr></thead>
          <tbody>
            {data?.map((a) => (
              <tr key={a.id}>
                <td>{a.student_name}</td><td>{a.student_code}</td><td>{a.title}</td>
                <td><Badge value={a.status} /></td>
                <td className="row-actions">
                  {CAN_SCHEDULE.includes(a.status) && (
                    <button className="btn ghost" onClick={() => openSchedule(a.id)}>Mời phỏng vấn</button>
                  )}
                  {NEXT[a.status] && (
                    <select value="" onChange={(e) => e.target.value && setStatus(a.id, e.target.value)}>
                      <option value="">Cập nhật…</option>
                      {NEXT[a.status].map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                    </select>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataState>
    </>
  );
}
