import { schoolApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';

export default function SchoolDashboard() {
  const { data, loading, error } = useFetch(schoolApi.dashboard);
  const items = data ? [
    ['Sinh viên', data.students], ['Doanh nghiệp đã xác minh', data.companies],
    ['Yêu cầu chờ duyệt', data.pendingRequests], ['SV đã có nơi thực tập', data.placed],
  ] : [];
  return (
    <>
      <PageHeader title="Tổng quan" sub="Tình hình đợt thực tập hiện tại" />
      <DataState loading={loading} error={error}>
        <div className="stats">
          {items.map(([label, value]) => (
            <div className="card stat" key={label}><span>{label}</span><strong>{value}</strong></div>
          ))}
        </div>
      </DataState>
    </>
  );
}
