import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthContext';
import { findActivityByCode, isActivityOpen, joinActivity, saveProfile } from '../lib/db';
import { formatTime } from '../lib/hooks';
import { errorMessage } from '../lib/errors';
import Loading from '../components/Loading';

export default function Join() {
  const { code } = useParams();
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [state, setState] = useState({ loading: true });
  const [name, setName] = useState(profile.name || '');
  const [studentId, setStudentId] = useState(profile.studentId || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const aid = await findActivityByCode(code);
        if (!aid) return !cancelled && setState({ notFound: true });
        const aSnap = await getDoc(doc(db, 'activities', aid));
        if (!aSnap.exists()) return !cancelled && setState({ notFound: true });
        const activity = { id: aid, ...aSnap.data() };
        if (activity.ownerId === user.uid) return navigate(`/a/${aid}/manage`, { replace: true });
        const mSnap = await getDoc(doc(db, 'activities', aid, 'members', user.uid));
        if (mSnap.exists()) return navigate(`/a/${aid}`, { replace: true });
        return !cancelled && setState({ activity });
      } catch (e) {
        return !cancelled && setState({ error: errorMessage(e) });
      }
    })();
    return () => { cancelled = true; };
  }, [code, user.uid, navigate]);

  if (state.loading) return <Loading />;
  if (state.notFound) {
    return (
      <section className="card narrow">
        <h2>找不到活動</h2>
        <p>活動代碼「{code}」不存在，請確認代碼是否正確。</p>
        <Link to="/" className="btn">回首頁</Link>
      </section>
    );
  }
  if (state.error) return <section className="card narrow"><p className="error">{state.error}</p></section>;

  const { activity } = state;
  const open = isActivityOpen(activity);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) return setError('請輸入姓名');
    if (!studentId.trim()) return setError('請輸入學號');
    setBusy(true);
    try {
      const p = { name: name.trim(), studentId: studentId.trim() };
      if (p.name !== profile.name || p.studentId !== profile.studentId) await saveProfile(user.uid, p);
      await joinActivity(activity.id, activity, user, p);
      navigate(`/a/${activity.id}`, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <section className="card narrow">
      <p className="muted small">加入活動</p>
      <h2>{activity.title}</h2>
      {activity.ownerName && <p className="muted">老師：{activity.ownerName}</p>}
      {activity.description && <p className="desc">{activity.description}</p>}
      {activity.deadline && <p>選組截止：{formatTime(activity.deadline)}</p>}

      {!open ? (
        <p className="error">這個活動已經截止或被老師鎖定，無法加入。</p>
      ) : (
        <form onSubmit={submit} className="form">
          <p className="muted small">請確認你的資料，老師會用這些資料辨識你。</p>
          <label>姓名
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>學號
            <input value={studentId} onChange={(e) => setStudentId(e.target.value)} />
          </label>
          {error && <p className="error">{error}</p>}
          <button type="submit" className="btn primary" disabled={busy}>加入活動</button>
        </form>
      )}
    </section>
  );
}
