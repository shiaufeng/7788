import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { sendEmailVerification } from 'firebase/auth';
import { useAuth } from '../AuthContext';
import { errorMessage } from '../lib/errors';
import Loading from '../components/Loading';

export default function VerifyEmail() {
  const { user, verified, refreshUser, logout } = useAuth();
  const [params] = useSearchParams();
  const next = params.get('next') || '/';
  const navigate = useNavigate();
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user === undefined) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (verified) return <Navigate to={next} replace />;

  const check = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const ok = await refreshUser();
      if (ok) navigate(next, { replace: true });
      else setError('還沒有完成驗證，請先點擊信中的連結');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await sendEmailVerification(user);
      setMsg('驗證信已重新寄出');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <h1>請驗證你的 Email</h1>
        <p>
          我們已寄送驗證信到 <strong>{user.email}</strong>。
          請打開信中的連結完成驗證，再回到這裡按下方按鈕。
        </p>
        <p className="muted small">沒收到的話，請檢查垃圾郵件匣。</p>
        {error && <p className="error">{error}</p>}
        {msg && <p className="success">{msg}</p>}
        <div className="form">
          <button type="button" className="btn primary" onClick={check} disabled={busy}>我已完成驗證</button>
          <button type="button" className="btn" onClick={resend} disabled={busy}>重新寄送驗證信</button>
          <button type="button" className="link" onClick={logout}>改用其他帳號登入</button>
        </div>
      </div>
    </div>
  );
}
