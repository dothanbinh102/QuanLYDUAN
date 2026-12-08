import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { MENUS, ROLE_LABEL } from './menus.js';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">THB <span>Careers</span></div>
        <nav>
          {MENUS[user.role].map((m) => (
            <NavLink key={m.to} to={m.to} end={m.end} className="nav-item">
              {m.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="who">
            <strong>{user.full_name}</strong>
            <small>{ROLE_LABEL[user.role]}</small>
          </div>
          <button className="btn ghost" onClick={() => { logout(); navigate('/login'); }}>Đăng xuất</button>
        </div>
      </aside>
      <main className="content"><Outlet /></main>
    </div>
  );
}
