// FR-06: Hàng chờ yêu cầu tuyển dụng; duyệt / bổ sung / từ chối; biên tập, xuất bản, tạm dừng, đóng bài
import { Fragment, useState } from 'react';
import { schoolApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { SBadge, act, askReason, dateVN, Tabs, JOB_TYPE, usePeriods } from './common.jsx';

export default function JobRequestsPage() {
  const [tab, setTab] = useState('requests');
  return (
    <>
      <PageHeader title="Yêu cầu & bài đăng" sub="Doanh nghiệp gửi yêu cầu, nhà trường duyệt, biên tập rồi xuất bản bài" />
      <Tabs tabs={[['requests', 'Yêu cầu tuyển dụng'], ['posts', 'Bài đăng']]} value={tab} onChange={setTab} />
      {tab === 'requests' ? <Requests onApproved={() => setTab('posts')} /> : <Posts />}
    </>
  );
}

const REQ_TABS = [['', 'Tất cả'], ['SUBMITTED', 'Đã gửi'], ['REVIEWING', 'Đang xem xét'], ['NEED_INFO', 'Cần bổ sung'], ['APPROVED', 'Đã duyệt'], ['REJECTED', 'Từ chối']];
const WORK_MODE = { ONSITE: 'Tại văn phòng', HYBRID: 'Kết hợp', REMOTE: 'Từ xa' };

function Requests({ onApproved }) {
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useFetch(() => schoolApi.jobRequests(status || undefined), [status]);
  const [open, setOpen] = useState(null);

  const review = async (r, action) => {
    let note = null;
    if (action === 'NEED_INFO' || action === 'REJECT') {
      note = askReason(`${action === 'REJECT' ? 'Từ chối' : 'Yêu cầu bổ sung'} "${r.title}" – lý do (doanh nghiệp sẽ thấy):`);
      if (!note) return;
    }
    const res = await act(() => schoolApi.reviewJobRequest(r.id, action, note), reload, false);
    if (res && action === 'APPROVE' && confirm('Đã tạo bài đăng ở trạng thái Bản nháp. Chuyển sang biên tập?')) onApproved();
  };

  return (
    <>
      <Tabs tabs={REQ_TABS} value={status} onChange={setStatus} />
      <DataState loading={loading} error={error} empty={!data?.length}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Vị trí</th><th>Doanh nghiệp</th><th>Loại</th><th>SL</th><th>Hạn nộp</th><th>Đã chờ</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {data?.map((r) => (
                <Fragment key={r.id}>
                  <tr className={open === r.id ? 'selected' : ''}>
                    <td><button className="btn sm ghost" onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? 'Ẩn' : 'Xem'}</button> {r.title}</td>
                    <td>{r.company_name}{r.company_status !== 'VERIFIED' && <div className="note warn-text">DN chưa xác minh / bị khóa</div>}</td>
                    <td>{JOB_TYPE[r.job_type]}</td><td className="mono">{r.quantity}</td>
                    <td className="mono">{dateVN(r.deadline)}</td>
                    <td className={`mono ${r.overdue ? 'warn-text' : ''}`}>{r.waiting_days} ngày{r.overdue ? ' (quá hạn)' : ''}</td>
                    <td><SBadge kind="request" value={r.status} />{r.review_note && <div className="note">{r.review_note}</div>}</td>
                    <td className="actions">
                      {r.status === 'SUBMITTED' && <button className="btn sm primary" onClick={() => review(r, 'START')}>Nhận xử lý</button>}
                      {r.status === 'REVIEWING' && <>
                        <button className="btn sm primary" onClick={() => review(r, 'APPROVE')}>Duyệt</button>
                        <button className="btn sm ghost" onClick={() => review(r, 'NEED_INFO')}>Bổ sung</button>
                        <button className="btn sm ghost" onClick={() => review(r, 'REJECT')}>Từ chối</button>
                      </>}
                    </td>
                  </tr>
                  {open === r.id && (
                    <tr key={`${r.id}-d`}><td colSpan="8">
                      <div className="row">
                        <div><div className="note">Mô tả</div>{r.description || '—'}</div>
                        <div><div className="note">Yêu cầu</div>{r.requirements || '—'}</div>
                        <div><div className="note">Hình thức</div>{WORK_MODE[r.work_mode] || '—'}</div>
                        <div><div className="note">Phụ cấp</div>{r.benefits || '—'}</div>
                        <div><div className="note">Địa điểm</div>{r.location || '—'}</div>
                        <div><div className="note">Người liên hệ</div>{r.contact_person || '—'}</div>
                        <div><div className="note">Đợt</div>{r.period_name || '—'}</div>
                      </div>
                    </td></tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </DataState>
    </>
  );
}

const POST_ACTIONS = {
  DRAFT: [['PUBLISH', 'Xuất bản', 'primary']],
  PUBLISHED: [['PAUSE', 'Tạm dừng'], ['CLOSE', 'Đóng']],
  PAUSED: [['RESUME', 'Mở lại', 'primary'], ['CLOSE', 'Đóng']],
};

function Posts() {
  const { data, loading, error, reload } = useFetch(() => schoolApi.posts());
  const periods = usePeriods();
  const [form, setForm] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const edit = (p) => setForm({ id: p.id, title: p.display_title, content: p.content || p.requirements || '', major: p.major || '', periodId: p.period_id || '' });
  const save = async (e) => {
    e.preventDefault();
    const { id, ...body } = form;
    if (await act(() => schoolApi.updatePost(id, body), reload, false)) setForm(null);
  };
  const change = (p, action, label) => confirm(`${label} "${p.display_title}"?`) && act(() => schoolApi.setPostStatus(p.id, action), reload, false);

  return (
    <>
      {form && (
        <form className="card form" onSubmit={save}>
          <label>Tiêu đề đã chuẩn hóa<input required maxLength="200" value={form.title} onChange={set('title')} /></label>
          <div className="row">
            <label>Ngành được gắn (BR-06)<input value={form.major} onChange={set('major')} placeholder="Kỹ thuật phần mềm" /></label>
            <label>Đợt
              <select value={form.periodId} onChange={set('periodId')}>
                <option value="">— Chọn đợt —</option>
                {periods.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          </div>
          <label>Nội dung đã biên tập<textarea rows="5" value={form.content} onChange={set('content')} /></label>
          <div className="row-actions">
            <button className="btn primary">Lưu</button>
            <button type="button" className="btn ghost" onClick={() => setForm(null)}>Hủy</button>
          </div>
        </form>
      )}
      <DataState loading={loading} error={error} empty={!data?.length}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Bài đăng</th><th>Doanh nghiệp</th><th>Ngành / Đợt</th><th>Hạn nộp</th><th>Đơn</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {data?.map((p) => (
                <tr key={p.id}>
                  <td>{p.display_title}{p.display_title !== p.request_title && <div className="note">Gốc: {p.request_title}</div>}</td>
                  <td>{p.company_name}<div className="note">{JOB_TYPE[p.job_type]}</div></td>
                  <td>{p.major || <span className="warn-text">Chưa gắn ngành</span>}<div className="note">{p.period_name || 'Chưa gắn đợt'}</div></td>
                  <td className="mono">{dateVN(p.deadline)}</td>
                  <td className="mono">{p.application_count} ({p.accepted_count}/{p.quantity} nhận)</td>
                  <td><SBadge kind="post" value={p.status} />{p.published_at && <div className="note mono">{dateVN(p.published_at)}</div>}</td>
                  <td className="actions">
                    {p.status !== 'CLOSED' && <button className="btn sm ghost" onClick={() => edit(p)}>Biên tập</button>}
                    {POST_ACTIONS[p.status]?.map(([a, label, tone]) => (
                      <button key={a} className={`btn sm ${tone || 'ghost'}`} onClick={() => change(p, a, label)}>{label}</button>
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
