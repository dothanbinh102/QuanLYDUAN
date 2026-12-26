import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '../../api/index.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function PasswordResetPage({ reset = false }) {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const { clearSession } = useAuth();
  const token = new URLSearchParams(hash.slice(1)).get('token');
  const [state, setState] = useState({ busy: false, error: '', message: '' });

  async function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setState({ busy: true, error: '', message: '' });
    try {
      const { message } = reset
        ? await authApi.resetPassword({ token, password: data.get('password'), confirmation: data.get('confirmation') })
        : await authApi.requestPasswordReset(data.get('email'));
      if (reset) {
        clearSession();
        navigate('/reset-password', { replace: true });
      }
      setState({ busy: false, error: '', message });
    } catch (error) {
      setState({ busy: false, error: error.message, message: '' });
    }
  }

  return <div className="login-wrap">
    <section className="login-side">
      <div className="brand big">THB <span>Careers</span></div>
    </section>
    <form className="card login-card" onSubmit={submit}>
      <h2>{reset ? 'Đặt lại mật khẩu' : 'Quên mật khẩu'}</h2>
      {state.message ? <p role="status">{state.message}</p> : reset && !token ? (
        <p>Liên kết không hợp lệ. <Link to="/forgot-password">Yêu cầu gửi liên kết mới</Link>.</p>
      ) : (
        <>
          {reset ? <>
            <label>Mật khẩu mới
              <input type="password" name="password" autoComplete="new-password" required minLength={8} maxLength={72} />
            </label>
            <label>Nhập lại mật khẩu mới
              <input type="password" name="confirmation" autoComplete="new-password" required minLength={8} maxLength={72} />
            </label>
          </> : <label>Email
            <input name="email" type="email" autoComplete="email" required maxLength={120} />
          </label>}
          {state.error && <p className="error" role="alert">{state.error}</p>}
          <button className="btn primary" disabled={state.busy}>
            {state.busy ? 'Đang xử lý…' : reset ? 'Lưu mật khẩu mới' : 'Gửi liên kết đặt lại'}
          </button>
          {reset && state.error && <Link to="/forgot-password">Yêu cầu gửi liên kết mới</Link>}
        </>
      )}
      <Link to="/login">Về trang đăng nhập</Link>
    </form>
  </div>;
}
