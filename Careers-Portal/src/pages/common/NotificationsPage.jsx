import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { notificationApi } from '../../api/index.js';
import { PageHeader, useFetch, DataState } from '../../components/ui.jsx';
import { fmtDateTime, run } from '../company/common.jsx';
import { NOTIFICATIONS_CHANGED } from './NotificationLabel.jsx';

// FR-21: thông báo trong ứng dụng, dùng chung cho mọi vai trò (50 thông báo gần nhất)
export default function NotificationsPage() {
  const { data, loading, error, reload } = useFetch(notificationApi.list);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const navigate = useNavigate();
  const rows = (data || []).filter((n) => !onlyUnread || !n.is_read);
  const changed = () => { reload(); window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED)); };

  const open = async (n) => {
    if (!n.is_read) {
      if (!(await run(() => notificationApi.read(n.id)))) return;
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    }
    if (n.link) navigate(n.link); else reload();
  };

  return (
    <>
      <PageHeader title="Thông báo">
        <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input type="checkbox" style={{ width: 'auto' }} checked={onlyUnread} onChange={(e) => setOnlyUnread(e.target.checked)} />
          Chỉ chưa đọc
        </label>
        {data?.some((n) => !n.is_read) && (
          <button className="btn ghost" onClick={() => run(notificationApi.readAll, changed)}>Đánh dấu đã đọc tất cả</button>
        )}
      </PageHeader>
      <DataState loading={loading && !data} error={error}>
        {rows.length ? (
          <div className="noti-list">
            {rows.map((n) => (
              <button key={n.id} className={`noti ${n.is_read ? '' : 'unread'}`} onClick={() => open(n)}>
                <strong>{n.title}</strong>
                {n.body && <span>{n.body}</span>}
                <span>{fmtDateTime(n.created_at)}{!n.is_read && ' · Chưa đọc'}</span>
              </button>
            ))}
          </div>
        ) : <div className="empty">{onlyUnread ? 'Bạn đã đọc hết thông báo' : 'Chưa có thông báo'}</div>}
      </DataState>
    </>
  );
}
