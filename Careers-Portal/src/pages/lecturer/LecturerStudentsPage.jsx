import { Link } from 'react-router-dom';
import { lecturerApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { SBadge, TableWrap, fmtScore } from '../company/common.jsx';

// US-06: tình trạng báo cáo tuần này
function WeekStatus({ value, missing }) {
  if (value === 'LATE') return <><span className="badge bad">Trễ</span><div className="muted">Thiếu tuần {missing.join(', ')}</div></>;
  if (value === 'SUBMITTED') return <span className="badge ok">Đã nộp</span>;
  if (value === 'NOT_DUE') return <span className="badge mute">Chưa đến hạn</span>;
  return '—';
}

// FR-16: danh sách SV mình hướng dẫn (BR-16: backend chỉ trả SV của GVHD đang đăng nhập)
export default function LecturerStudentsPage() {
  const { data, loading, error } = useFetch(lecturerApi.students);
  const late = (data || []).filter((s) => s.week_status === 'LATE');
  return (
    <>
      <PageHeader title="Sinh viên hướng dẫn" />
      {late.length > 0 && (
        <section className="error-list">
          <strong>{late.length} sinh viên trễ báo cáo tuần</strong>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {late.map((s) => (
              <li key={s.internship_id}>
                <Link style={{ color: 'inherit' }} to={`/lecturer/students/${s.internship_id}`}>{s.student_name}</Link>
                {' – thiếu tuần '}{s.missing_weeks.join(', ')}
              </li>
            ))}
          </ul>
        </section>
      )}
      <DataState loading={loading} error={error} empty={!data?.length}>
        <TableWrap>
          <table className="table">
            <thead><tr><th>Sinh viên</th><th>MSSV</th><th>Nơi thực tập</th><th>Mentor</th><th>Trạng thái</th><th>Tuần này</th><th>Báo cáo</th><th>Chưa nhận xét</th><th>Điểm GVHD</th><th /></tr></thead>
            <tbody>
              {data?.map((s) => (
                <tr key={s.internship_id}>
                  <td>{s.student_name}</td><td>{s.student_code}</td><td>{s.company_name}</td>
                  <td>{s.mentor_name || '—'}</td>
                  <td><SBadge kind="internship" value={s.status} /></td>
                  <td><WeekStatus value={s.week_status} missing={s.missing_weeks} /></td>
                  <td>{s.report_count}</td>
                  <td>{s.uncommented_count > 0 ? <span className="badge warn">{s.uncommented_count}</span> : '0'}</td>
                  <td>{fmtScore(s.lecturer_score)}</td>
                  <td className="row-actions">
                    <Link className="btn sm ghost" to={`/lecturer/students/${s.internship_id}`}>Báo cáo tuần</Link>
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
