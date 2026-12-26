import { useState } from 'react';
import { companyApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState, Badge } from '../../components/ui.jsx';
import { TableWrap, MODE_LABEL, appBadge, fmtDateTime } from './common.jsx';

// FR-11: danh sách lịch phỏng vấn của doanh nghiệp. Đặt lịch mới ở màn hình Ứng viên.
export default function InterviewsPage() {
  const { data, loading, error } = useFetch(companyApi.interviews);
  const [showPast, setShowPast] = useState(false);
  const now = new Date();
  const rows = (data || []).filter((iv) => showPast || new Date(iv.scheduled_at.replace(' ', 'T')) >= now);

  return (
    <>
      <PageHeader title="Lịch phỏng vấn" sub="Đặt lịch mới từ màn hình Ứng viên">
        <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input type="checkbox" style={{ width: 'auto' }} checked={showPast} onChange={(e) => setShowPast(e.target.checked)} />
          Hiện cả lịch đã qua
        </label>
      </PageHeader>
      <DataState loading={loading} error={error} empty={!rows.length}>
        <TableWrap>
          <table className="table">
            <thead><tr><th>Thời gian</th><th>Sinh viên</th><th>MSSV</th><th>Vị trí</th><th>Hình thức</th><th>Địa điểm / link</th><th>Đơn</th></tr></thead>
            <tbody>
              {rows.map((iv) => (
                <tr key={iv.id}>
                  <td>{fmtDateTime(iv.scheduled_at)}</td>
                  <td>{iv.student_name}</td><td>{iv.student_code}</td><td>{iv.title}</td>
                  <td>{MODE_LABEL[iv.mode] || iv.mode}</td>
                  <td>{iv.location || '—'}{iv.note && <div className="muted">{iv.note}</div>}</td>
                  <td><Badge value={appBadge(iv.app_status, iv.job_type)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </DataState>
    </>
  );
}
