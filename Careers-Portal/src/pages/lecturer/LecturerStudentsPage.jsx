import { lecturerApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState, Badge } from '../../components/ui.jsx';

export default function LecturerStudentsPage() {
  const { data, loading, error } = useFetch(lecturerApi.students);
  return (
    <>
      <PageHeader title="Sinh viên hướng dẫn" />
      <DataState loading={loading} error={error} empty={!data?.length}>
        <table className="table">
          <thead><tr><th>Sinh viên</th><th>MSSV</th><th>Nơi thực tập</th><th>Trạng thái</th><th>Điểm</th></tr></thead>
          <tbody>
            {data?.map((s) => (
              <tr key={s.internship_id}>
                <td>{s.student_name}</td><td>{s.student_code}</td><td>{s.company_name}</td>
                <td><Badge value={s.status} /></td><td>{s.final_score ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataState>
    </>
  );
}
