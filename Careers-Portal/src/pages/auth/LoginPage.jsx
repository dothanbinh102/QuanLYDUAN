import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth, HOME_BY_ROLE } from '../../context/AuthContext.jsx';

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const u = await login(form.email, form.password);
      navigate(HOME_BY_ROLE[u.role]);
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  return (
    <div className="login-wrap">
      <section className="login-side">
        <div className="brand big">THB <span>Careers</span></div>
        <p>Nơi nhà trường, sinh viên và doanh nghiệp gặp nhau trong mùa thực tập.</p>
      </section>
      <form className="card login-card" onSubmit={submit}>
        <h2>Đăng nhập</h2>
        <label>Email
          <input type="email" value={form.email} required
            onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label>Mật khẩu
          <input type="password" value={form.password} required
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Đang vào…' : 'Đăng nhập'}</button>
        <Link to="/forgot-password">Quên mật khẩu?</Link>
      </form>
    </div>
  );
}
