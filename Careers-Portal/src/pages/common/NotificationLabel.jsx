import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { notificationApi } from '../../api/index.js';
import './notifications.css';

export const NOTIFICATIONS_CHANGED = 'thb:notifications-changed';
const REFRESH_MS = 60000;

// Mục "Thông báo" trên menu kèm số chưa đọc: cập nhật khi chuyển trang, khi vừa đọc và mỗi phút
export default function NotificationLabel() {
  const { pathname } = useLocation();
  const [count, setCount] = useState(0);
  useEffect(() => {
    let alive = true;
    // Lỗi mạng khi đếm không làm phiền người dùng, lần sau đếm lại
    const load = () => notificationApi.unreadCount().then((r) => alive && setCount(r.count)).catch(() => {});
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    window.addEventListener(NOTIFICATIONS_CHANGED, load);
    return () => { alive = false; clearInterval(timer); window.removeEventListener(NOTIFICATIONS_CHANGED, load); };
  }, [pathname]);
  return <>Thông báo{count > 0 && <span className="noti-count" aria-label={`${count} chưa đọc`}>{count > 99 ? '99+' : count}</span>}</>;
}
