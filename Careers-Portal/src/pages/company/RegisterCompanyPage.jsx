import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { authApi } from '../../api/index.js';
import { useAuth, HOME_BY_ROLE } from '../../context/AuthContext.jsx';

const EMPTY = {
  companyName: '', taxCode: '', address: '', website: '', fullName: '', email: '', password: '', confirmation: '',
};

// FR-04: trang công khai để doanh nghiệp tự đăng ký. BR-20: đăng nhập được sau khi nhà trường xác minh.
export default function RegisterCompanyPage() {
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (user) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;

  const field = (name) => ({ name, value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmation) return setError('Mật khẩu nhập lại chưa khớp');
    setBusy(true); setError('');
    try {
      const { confirmation, ...data } = form;
      await authApi.registerCompany(data);
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  return (
    <div className="login-wrap">
      <section className="login-side">
        <div className="brand big">THB <span>Careers</span></div>
        <p>Đăng ký để gửi nhu cầu tuyển thực tập sinh và nhân viên tới nhà trường.</p>
      </section>
      {done ? (
        <div className="card login-card" role="status">
          <h2>Chờ Nhà trường xác minh</h2>
          <p>Đã nhận hồ sơ của <strong>{form.companyName}</strong>.</p>
          <p>Bạn đăng nhập được bằng <strong>{form.email}</strong> sau khi nhà trường xác minh doanh nghiệp.</p>
          <Link to="/login">Về trang đăng nhập</Link>
        </div>
      ) : (
        <form className="card login-card" onSubmit={submit}>
          <h2>Đăng ký doanh nghiệp</h2>
          <label>Tên doanh nghiệp *<input {...field('companyName')} required maxLength={200} autoComplete="organization" /></label>
          <label>Mã số thuế *<input {...field('taxCode')} required maxLength={20} /></label>
          <label>Địa chỉ<input {...field('address')} maxLength={255} autoComplete="street-address" /></label>
          <label>Website<input {...field('website')} maxLength={150} placeholder="https://" /></label>
          <label>Người liên hệ *<input {...field('fullName')} required maxLength={100} autoComplete="name" /></label>
          <label>Email đăng nhập *<input {...field('email')} type="email" required maxLength={120} autoComplete="email" /></label>
          <label>Mật khẩu (từ 8 ký tự) *
            <input {...field('password')} type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
          </label>
          <label>Nhập lại mật khẩu *
            <input {...field('confirmation')} type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn primary" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi đăng ký'}</button>
          <Link to="/login">Đã có tài khoản? Đăng nhập</Link>
        </form>
      )}
    </div>
  );
}
