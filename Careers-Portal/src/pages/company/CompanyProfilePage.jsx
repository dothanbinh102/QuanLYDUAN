import { useEffect, useState } from 'react';
import { companyApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { SBadge, MAX_TEXT, run } from './common.jsx';

const NOTICE = {
  PENDING: 'Hồ sơ đang chờ nhà trường xác minh. Bạn lưu nháp được yêu cầu tuyển dụng, xác minh xong mới gửi được.',
  NEED_INFO: 'Nhà trường cần bạn bổ sung hồ sơ. Sửa thông tin bên dưới rồi bấm Lưu và gửi lại.',
  REJECTED: 'Hồ sơ đã bị từ chối nên không gửi được yêu cầu tuyển dụng.',
  SUSPENDED: 'Doanh nghiệp đang bị tạm khóa nên không gửi được yêu cầu tuyển dụng.',
};

// FR-04 (phía doanh nghiệp): xem và sửa hồ sơ. Mã số thuế chỉ sửa được khi chưa xác minh xong.
export default function CompanyProfilePage() {
  const { data, loading, error, reload } = useFetch(companyApi.profile);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setForm({ taxCode: data.tax_code || '', name: data.name || '', address: data.address || '', website: data.website || '', description: data.description || '' });
  }, [data]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  // Cần bổ sung -> lưu rồi gửi lại cho nhà trường (docs/trang-thai.md mục 1)
  const editableTax = ['PENDING', 'NEED_INFO'].includes(data?.verify_status);
  const submit = async (e) => {
    e.preventDefault();
    const resend = e.nativeEvent.submitter?.value === 'resend';
    setSaving(true);
    await run(async () => {
      await companyApi.updateProfile(form);
      if (resend) await companyApi.resubmitProfile();
    }, () => { alert(resend ? 'Đã gửi lại, chờ nhà trường xác minh' : 'Đã lưu hồ sơ'); reload(); });
    setSaving(false);
  };

  return (
    <>
      <PageHeader title="Hồ sơ doanh nghiệp" sub="Nhà trường dùng hồ sơ này để xác minh doanh nghiệp" />
      <DataState loading={loading} error={error} empty={!data}>
        {data && data.verify_status !== 'VERIFIED' && (
          <div className="card" style={{ marginBottom: 16 }}>
            {NOTICE[data.verify_status]}
            {data.verify_note && ['NEED_INFO', 'REJECTED', 'SUSPENDED'].includes(data.verify_status) && (
              <p style={{ margin: '8px 0 0' }}><strong>Lý do từ nhà trường:</strong> {data.verify_note}</p>
            )}
          </div>
        )}
        {form && (
          <form className="card form" onSubmit={submit}>
            <div className="row">
              <label>Mã số thuế<input maxLength="20" value={form.taxCode} onChange={set('taxCode')} disabled={!editableTax} /></label>
              <label>Trạng thái xác minh<span><SBadge kind="company" value={data.verify_status} /></span></label>
            </div>
            <label>Tên doanh nghiệp<input required maxLength="200" value={form.name} onChange={set('name')} /></label>
            <div className="row">
              <label>Địa chỉ<input maxLength="255" value={form.address} onChange={set('address')} /></label>
              <label>Website<input maxLength="150" value={form.website} onChange={set('website')} /></label>
            </div>
            <label>Giới thiệu<textarea rows="4" maxLength={MAX_TEXT} value={form.description} onChange={set('description')} /></label>
            <div className="row-actions">
              {data.verify_status === 'NEED_INFO' && <button className="btn primary" value="resend" disabled={saving}>Lưu và gửi lại</button>}
              <button className={`btn ${data.verify_status === 'NEED_INFO' ? 'ghost' : 'primary'}`} value="save" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu hồ sơ'}</button>
            </div>
          </form>
        )}
      </DataState>
    </>
  );
}
