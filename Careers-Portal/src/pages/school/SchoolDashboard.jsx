// FR-25: Tổng quan – 9 chỉ số, việc cần xử lý, xuất Excel, chọn đợt
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { schoolApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { PeriodSelect, usePeriods, downloadBlob, pct, num } from './common.jsx';

const METRICS = [
  ['placementRate', 'Tỷ lệ có nơi thực tập', pct, 'SV có thực tập đã xác nhận ÷ SV trong đợt'],
  ['offerRate', 'Tỷ lệ trúng tuyển', pct, 'Đơn trúng tuyển ÷ đơn đã nộp'],
  ['avgApplications', 'Số đơn trung bình mỗi SV', (v) => num(v, 1), 'Tổng đơn ÷ SV có ít nhất 1 đơn'],
  ['avgProcessingDays', 'Thời gian xử lý yêu cầu (G2)', (v) => (v == null ? '—' : `${num(v, 1)} ngày`), 'Từ lúc DN gửi đến khi xuất bản, ngày làm việc'],
  ['lecturerOnTimeRate', 'Có GVHD đúng hạn (G3)', pct, 'SV có GVHD trước ngày bắt đầu ÷ SV có nơi thực tập'],
  ['reportOnTimeRate', 'Nộp báo cáo đúng hạn (G4)', pct, 'Báo cáo đúng hạn ÷ báo cáo đã nộp'],
  ['completionRate', 'Tỷ lệ hoàn thành thực tập', pct, 'SV Đạt ÷ SV đã bắt đầu thực tập'],
  ['avgScore', 'Điểm thực tập trung bình', (v) => num(v, 2), 'Trung bình điểm tổng đã chốt'],
  ['hiredRate', 'Tỷ lệ nhận việc', pct, 'SV nhận việc ÷ SV năm cuối có đơn việc làm'],
];

const TODO = [
  ['companiesPending', 'Doanh nghiệp chờ xác minh', '/school/companies'],
  ['requestsWaiting', 'Yêu cầu tuyển dụng chờ xử lý', '/school/job-requests'],
  ['requestsOverdue', 'Yêu cầu quá hạn phản hồi (BR-04)', '/school/job-requests', true],
  ['postsDraft', 'Bài đăng chưa xuất bản', '/school/job-requests'],
  ['externalPending', 'Khai báo ngoài hệ thống chờ xác nhận', '/school/internships'],
  ['withoutLecturer', 'SV đang thực tập chưa có GVHD', '/school/internships'],
  ['unplacedOverdue', 'SV quá hạn chưa có nơi thực tập (BR-09)', '/school/students', true],
  ['pendingEval', 'Kết quả chờ chốt', '/school/results'],
];

export default function SchoolDashboard() {
  const periods = usePeriods();
  const [periodId, setPeriodId] = useState('');
  const [major, setMajor] = useState('');           // FR-25: lọc theo ngành
  const [companyId, setCompanyId] = useState('');   // FR-25: lọc theo doanh nghiệp
  const [lecturerId, setLecturerId] = useState(''); // FR-25: lọc theo GVHD
  const companies = useFetch(() => schoolApi.companies('VERIFIED'));
  const lecturers = useFetch(() => schoolApi.lecturers());
  const { data, loading, error } = useFetch(
    () => schoolApi.dashboard({
      periodId: periodId || undefined,
      major: major || undefined,
      companyId: companyId || undefined,
      lecturerId: lecturerId || undefined,
    }),
    [periodId, major, companyId, lecturerId]);

  const exportCsv = async (kind, name) => {
    try {
      downloadBlob(await schoolApi.exportCsv(kind, { periodId: periodId || undefined }), `${name}.csv`);
    } catch (e) { alert(e.message); }
  };

  return (
    <>
      <PageHeader title="Tổng quan" sub={data ? `${data.students} sinh viên trong phạm vi đang xem` : 'Chỉ số theo đợt thực tập'}>
        <div className="toolbar" style={{ margin: 0 }}>
          <PeriodSelect periods={periods.data} value={periodId} onChange={setPeriodId} />
          <select value={major} onChange={(e) => setMajor(e.target.value)}>
            <option value="">Mọi ngành</option>
            {data?.majors?.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <select value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
            <option value="">Mọi doanh nghiệp</option>
            {companies.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={lecturerId} onChange={(e) => setLecturerId(e.target.value)}>
            <option value="">Mọi GVHD</option>
            {lecturers.data?.map((l) => <option key={l.id} value={l.id}>{l.full_name}</option>)}
          </select>
          <button className="btn ghost" onClick={() => exportCsv('students', 'sinh-vien')}>Xuất DS sinh viên</button>
          <button className="btn ghost" onClick={() => exportCsv('results', 'ket-qua-thuc-tap')}>Xuất kết quả</button>
        </div>
      </PageHeader>
      <DataState loading={loading} error={error}>
        {data && (
          <>
            <section className="section">
              <h2>Việc cần xử lý</h2>
              <div className="todo-list">
                {TODO.map(([k, label, to, hot]) => (
                  <Link key={k} to={to} className={`todo-item ${hot && data.todo[k] ? 'hot' : ''}`}>
                    <span>{label}</span><strong className="mono">{data.todo[k]}</strong>
                  </Link>
                ))}
              </div>
            </section>
            <section className="section">
              <h2>Chỉ số</h2>
              <div className="kpis">
                {METRICS.map(([k, label, fmt, hint]) => (
                  <div className="card kpi" key={k} title={hint}>
                    <span>{label}</span>
                    <strong className="mono">{fmt(data.metrics[k])}</strong>
                    <small>{hint}</small>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </DataState>
    </>
  );
}
