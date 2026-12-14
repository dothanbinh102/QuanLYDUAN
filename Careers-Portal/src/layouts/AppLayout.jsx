import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { MENUS, ROLE_LABEL } from './menus.js';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [logoutError, setLogoutError] = useState('');

  const handleLogout = async () => {
    setLogoutError('');
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      setLogoutError(error.message);
    }
  };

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
          <button className="btn ghost" onClick={handleLogout}>Đăng xuất</button>
          {logoutError && <small role="alert">{logoutError}</small>}
        </div>
      </aside>
      <main className="content"><Outlet /></main>
    </div>
  );
}
