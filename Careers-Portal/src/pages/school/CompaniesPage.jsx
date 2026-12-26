// FR-04: Xác minh / yêu cầu bổ sung / từ chối / tạm khóa doanh nghiệp (BR-01, BR-18, BR-20)
import { useState } from 'react';
import { schoolApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { SBadge, act, askReason, dateVN, Tabs } from './common.jsx';

// [action, nhãn, cần lý do, câu xác nhận]
const ACTIONS = {
  PENDING: [['VERIFY', 'Xác minh'], ['NEED_INFO', 'Yêu cầu bổ sung', true], ['REJECT', 'Từ chối', true]],
  VERIFIED: [['SUSPEND', 'Tạm khóa', true]],
  SUSPENDED: [['UNSUSPEND', 'Mở khóa']],
};
const TABS = [['', 'Tất cả'], ['PENDING', 'Chờ xác minh'], ['NEED_INFO', 'Cần bổ sung'], ['VERIFIED', 'Đã xác minh'], ['SUSPENDED', 'Tạm khóa'], ['REJECTED', 'Từ chối']];
const safeUrl = (u) => {
  if (!u) return null;
  const s = String(u).trim();
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return null; // chặn javascript:, data:, ...
  return `https://${s}`;
};

export default function CompaniesPage() {
  const [status, setStatus] = useState('PENDING');
  const { data, loading, error, reload } = useFetch(() => schoolApi.companies(status || undefined), [status]);

  const run = (c, action, label, needReason) => {
    let reason = null;
    if (needReason) {
      reason = askReason(`${label} "${c.name}" – nhập lý do (doanh nghiệp sẽ thấy):`);
      if (!reason) return;
    } else if (!confirm(`${label} "${c.name}"?`)) return;
    act(() => schoolApi.verifyCompany(c.id, action, reason), reload, false);
  };

  return (
    <>
      <PageHeader title="Doanh nghiệp" sub="Chỉ doanh nghiệp đã xác minh mới gửi được yêu cầu tuyển dụng (BR-01)" />
      <Tabs tabs={TABS} value={status} onChange={setStatus} />
      <DataState loading={loading} error={error} empty={!data?.length}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Doanh nghiệp</th><th>Mã số thuế</th><th>Người liên hệ</th><th>Minh chứng</th><th>Ngày ĐK</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {data?.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}<div className="note">{c.address}</div></td>
                  <td className="mono">{c.tax_code || <span className="warn-text">Thiếu</span>}</td>
                  <td>{c.hr_name}<div className="note">{c.hr_email}</div></td>
                  <td>{safeUrl(c.website) ? <a href={safeUrl(c.website)} target="_blank" rel="noreferrer">Website</a> : <span className="warn-text">Thiếu</span>}</td>
                  <td className="mono">{dateVN(c.created_at)}</td>
                  <td>
                    <SBadge kind="company" value={c.verify_status} />
                    {c.verify_note && <div className="note">{c.verify_note}</div>}
                    {c.open_posts > 0 && <div className="note">{c.open_posts} bài đang mở</div>}
                  </td>
                  <td className="actions">
                    {ACTIONS[c.verify_status]?.map(([a, label, needReason]) => (
                      <button key={a} className={`btn sm ${a === 'VERIFY' ? 'primary' : 'ghost'}`}
                        onClick={() => run(c, a, label, needReason)}>{label}</button>
                    ))}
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
