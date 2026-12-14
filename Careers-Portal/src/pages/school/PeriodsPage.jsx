// FR-02: Đợt thực tập (thời gian, hạn có nơi thực tập, hạn đăng ký GVHD, hạn báo cáo) + tham số cấu hình
import { useEffect, useState } from 'react';
import { schoolApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { SBadge, act, dateVN, usePeriods } from './common.jsx';

const EMPTY = { name: '', startDate: '', endDate: '', placementDeadline: '', wishDeadline: '', reportWeekday: 7 };
const WEEKDAY = ['', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
const NEXT = { DRAFT: [['OPEN', 'Mở đợt']], OPEN: [['RUNNING', 'Bắt đầu'], ['DRAFT', 'Về nháp']], RUNNING: [['CLOSED', 'Đóng đợt']] };

export default function PeriodsPage() {
  const { data, loading, error, reload } = usePeriods();
  const [form, setForm] = useState(null); // { id?, ...EMPTY }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const edit = (p) => setForm({
    id: p.id, name: p.name, startDate: p.start_date, endDate: p.end_date,
    placementDeadline: p.placement_deadline || '', wishDeadline: p.wish_deadline || '', reportWeekday: p.report_weekday,
  });
  const submit = async (e) => {
    e.preventDefault();
    const { id, ...body } = form;
    const r = await act(() => (id ? schoolApi.updatePeriod(id, body) : schoolApi.createPeriod(body)), reload, false);
    if (r) setForm(null);
  };

  return (
    <>
      <PageHeader title="Đợt thực tập" sub="Cấu hình thời gian và các mốc hạn của từng đợt">
        <button className="btn primary" onClick={() => setForm(EMPTY)}>+ Tạo đợt</button>
      </PageHeader>

      {form && (
        <form className="card form" onSubmit={submit}>
          <label>Tên đợt<input required maxLength="150" value={form.name} onChange={set('name')} placeholder="Thực tập HK2 2026-2027" /></label>
          <div className="row">
            <label>Ngày bắt đầu<input type="date" required value={form.startDate} onChange={set('startDate')} /></label>
            <label>Ngày kết thúc<input type="date" required value={form.endDate} onChange={set('endDate')} /></label>
            <label>Hạn có nơi thực tập (BR-09)<input type="date" value={form.placementDeadline} onChange={set('placementDeadline')} /></label>
            <label>Hạn đăng ký GVHD (BR-11)<input type="date" value={form.wishDeadline} onChange={set('wishDeadline')} /></label>
            <label>Hạn nộp báo cáo tuần (BR-12)
              <select value={form.reportWeekday} onChange={set('reportWeekday')}>
                {WEEKDAY.slice(1).map((d, i) => <option key={d} value={i + 1}>{d}</option>)}
              </select>
            </label>
          </div>
          <div className="row-actions">
            <button className="btn primary">{form.id ? 'Lưu' : 'Tạo đợt'}</button>
            <button type="button" className="btn ghost" onClick={() => setForm(null)}>Hủy</button>
          </div>
        </form>
      )}

      <DataState loading={loading} error={error} empty={!data?.length}>
        <div className="table-wrap section">
          <table className="table">
            <thead><tr><th>Đợt</th><th>Thời gian</th><th>Hạn có nơi TT</th><th>Hạn ĐK GVHD</th><th>Báo cáo</th><th>SV</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {data?.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td className="mono">{dateVN(p.start_date)} – {dateVN(p.end_date)}</td>
                  <td className="mono">{dateVN(p.placement_deadline)}</td>
                  <td className="mono">{dateVN(p.wish_deadline)}</td>
                  <td>{WEEKDAY[p.report_weekday]}</td>
                  <td className="mono">{p.student_count}</td>
                  <td><SBadge kind="period" value={p.status} /></td>
                  <td className="actions">
                    {p.status !== 'CLOSED' && <button className="btn sm ghost" onClick={() => edit(p)}>Sửa</button>}
                    {NEXT[p.status]?.map(([s, label]) => (
                      <button key={s} className="btn sm" onClick={() =>
                        confirm(`${label} "${p.name}"?`) && act(() => schoolApi.setPeriodStatus(p.id, s), reload, false)}>{label}</button>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataState>

      <Settings />
    </>
  );
}

// Tham số (CLAUDE.md quy tắc 5): Khoa đổi được, không cần sửa code
function Settings() {
  const { data, loading, error, reload } = useFetch(schoolApi.settings);
  const [values, setValues] = useState({});
  useEffect(() => { if (data) setValues(Object.fromEntries(data.map((s) => [s.key, s.value]))); }, [data]);
  const changed = data?.filter((s) => String(values[s.key]) !== String(s.value)) || [];
  const save = () => act(() => schoolApi.saveSettings(Object.fromEntries(changed.map((s) => [s.key, values[s.key]]))), reload);

  return (
    <section className="section">
      <h2>Tham số nghiệp vụ</h2>
      <DataState loading={loading} error={error}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Tham số</th><th>Ý nghĩa</th><th style={{ width: 140 }}>Giá trị</th></tr></thead>
            <tbody>
              {data?.map((s) => (
                <tr key={s.key}>
                  <td className="mono">{s.key}</td><td>{s.description}</td>
                  <td><input type="number" min="0" value={values[s.key] ?? ''} onChange={(e) => setValues({ ...values, [s.key]: e.target.value })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="row-actions" style={{ marginTop: 10 }}>
          <button className="btn primary" disabled={!changed.length} onClick={save}>Lưu tham số</button>
        </div>
      </DataState>
    </section>
  );
}
