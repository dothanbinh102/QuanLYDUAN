// FR-13, FR-14, FR-15: Nơi thực tập, xác nhận ngoài hệ thống, nguyện vọng và phân công GVHD
import { useState } from 'react';
import { schoolApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { SBadge, act, askReason, dateVN, PeriodSelect, Tabs, usePeriods } from './common.jsx';

export default function InternshipsPage() {
  const periods = usePeriods();
  const [periodId, setPeriodId] = useState('');
  const [tab, setTab] = useState('internships');
  const lecturers = useFetch(() => schoolApi.lecturers(periodId || undefined), [periodId]);
  return (
    <>
      <PageHeader title="Nơi thực tập & GVHD" sub="Xác nhận nơi thực tập, duyệt nguyện vọng, phân công và đổi GVHD">
        <PeriodSelect periods={periods.data} value={periodId} onChange={setPeriodId} />
      </PageHeader>
      <Tabs value={tab} onChange={setTab}
        tabs={[['internships', 'Nơi thực tập'], ['wishes', 'Nguyện vọng GVHD'], ['lecturers', 'Giảng viên & hạn mức']]} />
      {tab === 'internships' && <Internships periodId={periodId} lecturers={lecturers} />}
      {tab === 'wishes' && <Wishes periodId={periodId} periods={periods.data} onDone={lecturers.reload} />}
      {tab === 'lecturers' && <Lecturers lecturers={lecturers} />}
    </>
  );
}

const STATUS_TABS = [['', 'Tất cả'], ['PENDING_CONFIRM', 'Chờ xác nhận'], ['ACTIVE', 'Đang thực tập'], ['PENDING_EVAL', 'Chờ đánh giá'], ['FINALIZED', 'Đã chốt']];

function LecturerOptions({ lecturers }) {
  return lecturers?.map((l) => (
    <option key={l.id} value={l.id} disabled={l.assigned >= l.max_students}>
      {l.full_name} ({l.assigned}/{l.max_students}){l.assigned >= l.max_students ? ' – đủ' : ''}
    </option>
  ));
}

function Internships({ periodId, lecturers }) {
  const [status, setStatus] = useState('');
  const [noLecturer, setNoLecturer] = useState(false);
  const { data, loading, error, reload } = useFetch(
    () => schoolApi.internships({ periodId: periodId || undefined, status: status || undefined }), [periodId, status]);
  const [picked, setPicked] = useState([]);
  const [batchLecturer, setBatchLecturer] = useState('');
  const rows = noLecturer ? data?.filter((i) => i.status === 'ACTIVE' && !i.lecturer_id) : data;
  const reloadAll = () => { reload(); lecturers.reload(); setPicked([]); };

  const confirmExternal = (i, action) => {
    let reason = null;
    if (action === 'REJECT') { reason = askReason(`Từ chối khai báo của ${i.student_name} – lý do:`); if (!reason) return; }
    else if (!confirm(`Xác nhận ${i.student_name} thực tập tại "${i.company_name}"?`)) return;
    act(() => schoolApi.confirmInternship(i.id, action, reason), reloadAll, action === 'REJECT' ? undefined : false); // từ chối: hiện thông báo lùi hạn (BR-19)
  };
  const assign = (i, lecturerId) => {
    if (!lecturerId) return;
    let reason = null;
    if (i.lecturer_id) { reason = askReason(`Đổi GVHD của ${i.student_name} – lý do (lưu lịch sử):`); if (!reason) return; }
    act(() => schoolApi.assignLecturer(i.id, Number(lecturerId), reason), reloadAll, false);
  };
  const drop = (i) => {
    const reason = askReason(`Đánh dấu ${i.student_name} bỏ dở thực tập – lý do:`);
    if (reason) act(() => schoolApi.dropInternship(i.id, reason), reloadAll, false);
  };
  const batch = () => act(() => schoolApi.assignBatch(Number(batchLecturer), picked), reloadAll);
  const toggle = (id) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);

  return (
    <>
      <Tabs tabs={STATUS_TABS} value={status} onChange={setStatus} />
      <div className="toolbar">
        <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input type="checkbox" style={{ width: 'auto' }} checked={noLecturer} onChange={(e) => setNoLecturer(e.target.checked)} />
          Chỉ SV chưa có GVHD
        </label>
        {picked.length > 0 && <>
          <span>Đã chọn {picked.length} SV →</span>
          <select value={batchLecturer} onChange={(e) => setBatchLecturer(e.target.value)}>
            <option value="">Chọn GVHD</option><LecturerOptions lecturers={lecturers.data} />
          </select>
          <button className="btn primary" disabled={!batchLecturer} onClick={batch}>Phân công theo lô</button>
        </>}
      </div>
      <DataState loading={loading} error={error} empty={!rows?.length}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th /><th>Sinh viên</th><th>Nơi thực tập</th><th>Nguồn</th><th>Thời gian</th><th>GVHD</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {rows?.map((i) => (
                <tr key={i.id} className={picked.includes(i.id) ? 'selected' : ''}>
                  <td>{i.status === 'ACTIVE' && !i.lecturer_id &&
                    <input type="checkbox" style={{ width: 'auto' }} checked={picked.includes(i.id)} onChange={() => toggle(i.id)} />}</td>
                  <td>{i.student_name}<div className="note mono">{i.student_code}</div></td>
                  <td>{i.company_name}<div className="note">{i.position}</div>
                    {i.external_proof_url && <a className="note" href={i.external_proof_url} target="_blank" rel="noreferrer">Giấy tiếp nhận</a>}</td>
                  <td>{i.source === 'EXTERNAL' ? 'Tự tìm' : 'Hệ thống'}</td>
                  <td className="mono">{i.start_date ? `${dateVN(i.start_date)} – ${dateVN(i.end_date)}` : i.period_name}</td>
                  <td>{i.lecturer_name || <span className="warn-text">Chưa có</span>}</td>
                  <td><SBadge kind="internship" value={i.status} />{i.status_note && <div className="note">{i.status_note}</div>}
                    {i.overdue && <div className="note warn-text">Quá hạn xác nhận ({i.waiting_days} ngày làm việc)</div>}</td>
                  <td className="actions">
                    {i.status === 'PENDING_CONFIRM' && <>
                      <button className="btn sm primary" onClick={() => confirmExternal(i, 'CONFIRM')}>Xác nhận</button>
                      <button className="btn sm ghost" onClick={() => confirmExternal(i, 'REJECT')}>Từ chối</button>
                    </>}
                    {i.status === 'ACTIVE' && <>
                      <select value="" onChange={(e) => assign(i, e.target.value)}>
                        <option value="">{i.lecturer_id ? 'Đổi GVHD…' : 'Phân công GVHD…'}</option>
                        <LecturerOptions lecturers={lecturers.data?.filter((l) => l.id !== i.lecturer_id)} />
                      </select>
                      <button className="btn sm ghost" onClick={() => drop(i)}>Bỏ dở</button>
                    </>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataState>
    </>
  );
}

function Wishes({ periodId, periods, onDone }) {
  const { data, loading, error, reload } = useFetch(() => schoolApi.wishes(periodId || undefined), [periodId]);
  const period = periods?.find((p) => String(p.id) === String(periodId));
  const today = new Date().toLocaleDateString('sv-SE');
  const canApprove = period && (!period.wish_deadline || period.wish_deadline < today);
  const pending = data?.filter((w) => w.status === 'PENDING').length || 0;

  const approve = () => confirm(`Duyệt nguyện vọng đợt "${period.name}": xét NV1 rồi NV2 theo hạn mức từng GVHD?`) &&
    act(() => schoolApi.approveWishes(period.id), () => { reload(); onDone(); });

  return (
    <>
      <div className="toolbar">
        {!period && <span className="note">Chọn một đợt ở góc trên để duyệt nguyện vọng.</span>}
        {period && <span className="note">Hạn đăng ký GVHD: <span className="mono">{dateVN(period.wish_deadline)}</span>
          {!canApprove && ' – chưa hết hạn, chưa duyệt được'}</span>}
        <button className="btn primary" disabled={!canApprove || !pending} onClick={approve}>Duyệt nguyện vọng ({pending})</button>
      </div>
      <DataState loading={loading} error={error} empty={!data?.length}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Sinh viên</th><th>NV</th><th>Giảng viên</th><th>Trạng thái</th></tr></thead>
            <tbody>
              {data?.map((w) => (
                <tr key={w.id}>
                  <td>{w.student_name}<div className="note mono">{w.student_code}</div></td>
                  <td className="mono">{w.priority}</td><td>{w.lecturer_name}</td>
                  <td><SBadge kind="wish" value={w.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataState>
    </>
  );
}

function Lecturers({ lecturers }) {
  const { data, loading, error, reload } = lecturers;
  const setQuota = (l) => {
    const v = prompt(`Hạn mức mới cho ${l.full_name} (đang hướng dẫn ${l.assigned}):`, l.max_students);
    if (v !== null) act(() => schoolApi.setQuota(l.id, Number(v)), reload, false);
  };
  return (
    <DataState loading={loading} error={error} empty={!data?.length}>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Mã GV</th><th>Giảng viên</th><th>Bộ môn</th><th>Đang hướng dẫn / hạn mức</th><th>Còn</th><th /></tr></thead>
          <tbody>
            {data?.map((l) => (
              <tr key={l.id}>
                <td className="mono">{l.lecturer_code}</td>
                <td>{l.full_name}<div className="note">{l.email}</div></td>
                <td>{l.department}</td>
                <td className="mono">{l.assigned} / {l.max_students}</td>
                <td className={`mono ${l.assigned >= l.max_students ? 'warn-text' : ''}`}>{Math.max(0, l.max_students - l.assigned)}</td>
                <td className="actions"><button className="btn sm ghost" onClick={() => setQuota(l)}>Đổi hạn mức</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DataState>
  );
}
