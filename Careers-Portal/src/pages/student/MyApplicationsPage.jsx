import { studentApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState, Badge } from '../../components/ui.jsx';

export default function MyApplicationsPage() {
  const { data, loading, error, reload } = useFetch(studentApi.applications);
  const act = async (fn, id) => { try { await fn(id); reload(); } catch (e) { alert(e.message); } };
  return (
    <>
      <PageHeader title="Đơn của tôi" />
      <DataState loading={loading} error={error} empty={!data?.length}>
        <table className="table">
          <thead><tr><th>Vị trí</th><th>Công ty</th><th>Ngày nộp</th><th>Phỏng vấn</th><th>Trạng thái</th><th /></tr></thead>
          <tbody>
            {data?.map((a) => (
              <tr key={a.id}>
                <td>{a.title}</td><td>{a.company_name}</td><td>{a.created_at.slice(0, 10)}</td>
                <td>{a.interview_at || '—'}</td><td><Badge value={a.status} /></td>
                <td className="row-actions">
                  {['SUBMITTED', 'REVIEWING'].includes(a.status) &&
                    <button className="btn sm ghost" onClick={() => act(studentApi.withdraw, a.id)}>Rút đơn</button>}
                  {a.status === 'OFFERED' &&
                    <button className="btn sm primary" onClick={() => act(studentApi.accept, a.id)}>Nhận nơi này</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataState>
    </>
  );
}
