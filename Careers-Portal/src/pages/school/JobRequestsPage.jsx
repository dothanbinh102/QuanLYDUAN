import { schoolApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState, Badge } from '../../components/ui.jsx';

export default function JobRequestsPage() {
  const { data, loading, error, reload } = useFetch(schoolApi.jobRequests);
  const review = async (id, status) => {
    const note = status === 'REJECTED' ? prompt('Lý do từ chối?') : null;
    await schoolApi.reviewJobRequest(id, status, note);
    reload();
  };
  return (
    <>
      <PageHeader title="Yêu cầu tuyển dụng" sub="Duyệt yêu cầu từ doanh nghiệp, duyệt xong sẽ tự đăng bài" />
      <DataState loading={loading} error={error} empty={!data?.length}>
        <table className="table">
          <thead><tr><th>Vị trí</th><th>Doanh nghiệp</th><th>SL</th><th>Hạn</th><th>Trạng thái</th><th /></tr></thead>
          <tbody>
            {data?.map((r) => (
              <tr key={r.id}>
                <td>{r.title}</td><td>{r.company_name}</td><td>{r.quantity}</td><td>{r.deadline}</td>
                <td><Badge value={r.status} /></td>
                <td className="row-actions">
                  {r.status === 'PENDING' && <>
                    <button className="btn sm primary" onClick={() => review(r.id, 'APPROVED')}>Duyệt</button>
                    <button className="btn sm ghost" onClick={() => review(r.id, 'REJECTED')}>Từ chối</button>
                  </>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataState>
    </>
  );
}
