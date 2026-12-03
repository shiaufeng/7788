import { useState } from 'react';
import { useAuth } from '../AuthContext';
import { saveProfile } from '../lib/db';
import { errorMessage } from '../lib/errors';

export default function Profile() {
  const { user, profile } = useAuth();
  const [name, setName] = useState(profile.name || '');
  const [studentId, setStudentId] = useState(profile.studentId || '');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setMsg('');
    setError('');
    if (!name.trim()) return setError('請輸入姓名');
    setBusy(true);
    try {
      await saveProfile(user.uid, { name, studentId });
      setMsg('已儲存');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <section className="card narrow">
      <h2>個人資料</h2>
      <p className="muted small">登入帳號：{user.email}</p>
      <form onSubmit={submit} className="form">
        <label>姓名
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>學號（以學生身分加入活動時必填）
          <input value={studentId} onChange={(e) => setStudentId(e.target.value)} />
        </label>
        {error && <p className="error">{error}</p>}
        {msg && <p className="success">{msg}</p>}
        <button type="submit" className="btn primary" disabled={busy}>儲存</button>
        <p className="muted small">修改後，之後加入的活動會使用新資料；已加入的活動請在活動頁按「更新我的資料」。</p>
      </form>
    </section>
  );
}
