import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthContext';
import { isActivityOpen } from '../lib/db';

function StatusBadge({ activity }) {
  if (!activity) return null;
  return isActivityOpen(activity)
    ? <span className="badge open">開放選組</span>
    : <span className="badge closed">已截止</span>;
}

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [mine, setMine] = useState(null);
  const [joined, setJoined] = useState(null);
  const [code, setCode] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'activities'), where('ownerId', '==', user.uid));
    return onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      setMine(list);
    });
  }, [user.uid]);

  useEffect(() => onSnapshot(collection(db, 'users', user.uid, 'joined'), (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    list.sort((a, b) => (b.joinedAt?.toMillis?.() || 0) - (a.joinedAt?.toMillis?.() || 0));
    setJoined(list);
  }), [user.uid]);

  const join = (e) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (c) navigate(`/join/${c}`);
  };

  return (
    <div className="stack">
      <section className="card">
        <h2>加入活動</h2>
        <form onSubmit={join} className="row">
          <input
            className="code-input"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="輸入 6 碼活動代碼"
            maxLength={6}
          />
          <button type="submit" className="btn primary">加入</button>
        </form>
      </section>

      <section className="card">
        <div className="row between">
          <h2>我建立的活動</h2>
          <Link to="/new" className="btn primary">＋ 建立活動</Link>
        </div>
        {mine === null && <p className="muted">載入中…</p>}
        {mine?.length === 0 && <p className="muted">還沒有建立活動。</p>}
        <ul className="list">
          {mine?.map((a) => (
            <li key={a.id}>
              <Link to={`/a/${a.id}/manage`}>
                <span className="title">{a.title}</span>
                <span className="meta">代碼 {a.joinCode}</span>
                <StatusBadge activity={a} />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>我參加的活動</h2>
        {joined === null && <p className="muted">載入中…</p>}
        {joined?.length === 0 && <p className="muted">還沒有參加活動，輸入老師給的代碼或掃描 QR Code 加入。</p>}
        <ul className="list">
          {joined?.map((a) => (
            <li key={a.id}>
              <Link to={`/a/${a.id}`}>
                <span className="title">{a.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
