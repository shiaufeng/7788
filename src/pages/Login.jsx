import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendEmailVerification, sendPasswordResetEmail, updateProfile,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { useAuth } from '../AuthContext';
import { errorMessage } from '../lib/errors';
import Loading from '../components/Loading';

export default function Login() {
  const { user, verified } = useAuth();
  const [params] = useSearchParams();
  const next = params.get('next') || '/';
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // login | register | reset
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  if (user === undefined) return <Loading />;
  if (user && verified) return <Navigate to={next} replace />;
  if (user && !verified) return <Navigate to={`/verify-email?next=${encodeURIComponent(next)}`} replace />;

  const run = async (fn) => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const google = () => run(async () => {
    await signInWithPopup(auth, googleProvider);
  });

  const submit = (e) => {
    e.preventDefault();
    if (mode === 'login') {
      run(() => signInWithEmailAndPassword(auth, email.trim(), password));
    } else if (mode === 'register') {
      if (!name.trim()) return setError('請輸入姓名');
      if (password !== password2) return setError('兩次輸入的密碼不一樣');
      run(async () => {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim() });
        await sendEmailVerification(cred.user);
        navigate(`/verify-email?next=${encodeURIComponent(next)}`, { replace: true });
      });
    } else {
      run(async () => {
        await sendPasswordResetEmail(auth, email.trim());
        setInfo('已寄出重設密碼信，請到信箱收信（也請檢查垃圾郵件）');
      });
    }
    return undefined;
  };

  const switchMode = (m) => {
    setMode(m);
    setError('');
    setInfo('');
  };

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <h1>分組系統</h1>
        <p className="muted">老師建立活動，學生自己選組</p>

        {mode !== 'reset' && (
          <>
            <button type="button" className="btn google" onClick={google} disabled={busy}>
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
                <path fill="#FBBC05" d="M10.4 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.8-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6.1z" />
                <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.9l-7.8 6.1C6.6 42.6 14.6 48 24 48z" />
              </svg>
              使用 Google 登入
            </button>
            <div className="divider"><span>或使用 Email</span></div>
            <div className="tabs">
              <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => switchMode('login')}>登入</button>
              <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => switchMode('register')}>註冊</button>
            </div>
          </>
        )}

        {mode === 'reset' && <h2>重設密碼</h2>}

        <form onSubmit={submit} className="form">
          {mode === 'register' && (
            <label>姓名
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="王小明" autoComplete="name" />
            </label>
          )}
          <label>Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </label>
          {mode !== 'reset' && (
            <label>密碼
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              />
            </label>
          )}
          {mode === 'register' && (
            <label>確認密碼
              <input type="password" value={password2} onChange={(e) => setPassword2(e.target.value)} required minLength={6} autoComplete="new-password" />
            </label>
          )}

          {error && <p className="error">{error}</p>}
          {info && <p className="success">{info}</p>}

          <button type="submit" className="btn primary" disabled={busy}>
            {mode === 'login' && '登入'}
            {mode === 'register' && '註冊並寄送驗證信'}
            {mode === 'reset' && '寄送重設密碼信'}
          </button>
        </form>

        {mode === 'login' && (
          <button type="button" className="link" onClick={() => switchMode('reset')}>忘記密碼？</button>
        )}
        {mode === 'reset' && (
          <button type="button" className="link" onClick={() => switchMode('login')}>← 回到登入</button>
        )}
      </div>
    </div>
  );
}
