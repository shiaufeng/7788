import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthContext';
import { isActivityOpen, moveMember, syncMyMemberInfo } from '../lib/db';
import { useActivity, useNow, formatTime } from '../lib/hooks';
import { errorMessage } from '../lib/errors';
import Loading from '../components/Loading';

export default function StudentActivity() {
  const { id } = useParams();
  const { user, profile } = useAuth();
  const [me, setMe] = useState(undefined); // 我的成員資料
  const [busyGroup, setBusyGroup] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  useNow();

  useEffect(() => onSnapshot(
    doc(db, 'activities', id, 'members', user.uid),
    (s) => setMe(s.exists() ? { id: s.id, ...s.data() } : null),
    () => setMe(null),
  ), [id, user.uid]);

  const { activity, groups, members } = useActivity(id, { withChildren: !!me });

  if (activity === undefined || me === undefined) return <Loading />;
  if (activity === null) {
    return (
      <section className="card narrow">
        <h2>活動不存在</h2>
        <p>這個活動可能已被老師刪除。</p>
        <Link to="/" className="btn">回首頁</Link>
      </section>
    );
  }
  if (activity.ownerId === user.uid) return <Navigate to={`/a/${id}/manage`} replace />;
  if (!me) return <Navigate to={`/join/${activity.joinCode}`} replace />;

  const open = isActivityOpen(activity);
  const myGroup = groups.find((g) => g.id === me.groupId);
  const infoOutdated = profile.name !== me.name || profile.studentId !== me.studentId;

  const choose = async (gid) => {
    setError('');
    setMsg('');
    setBusyGroup(gid ?? 'leave');
    try {
      await moveMember(id, user.uid, gid);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyGroup(null);
    }
  };

  const sync = async () => {
    setError('');
    try {
      await syncMyMemberInfo(id, user.uid, profile);
      setMsg('已更新你在此活動的資料');
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="stack">
      <section className="card">
        <div className="row between wrap">
          <h2>{activity.title}</h2>
          {open ? <span className="badge open">開放選組</span> : <span className="badge closed">已截止</span>}
        </div>
        {activity.ownerName && <p className="muted">老師：{activity.ownerName}</p>}
        {activity.description && <p className="desc">{activity.description}</p>}
        {activity.deadline && <p>選組截止：{formatTime(activity.deadline)}</p>}

        <div className={`my-group ${myGroup ? 'has' : ''}`}>
          {myGroup ? <>你目前在 <strong>{myGroup.name}</strong></> : '你還沒有選組'}
          {myGroup && open && (
            <button type="button" className="btn ghost small" onClick={() => choose(null)} disabled={!!busyGroup}>退出這組</button>
          )}
        </div>
        {!open && !myGroup && <p className="muted small">選組已截止，老師會幫你安排組別。</p>}
        {infoOutdated && (
          <p className="small">
            你的個人資料已更新，<button type="button" className="link inline" onClick={sync}>更新我的資料</button>到這個活動
          </p>
        )}
        {error && <p className="error">{error}</p>}
        {msg && <p className="success">{msg}</p>}
      </section>

      {groups.length === 0 && <p className="muted center">老師還沒有建立組別。</p>}

      <div className="group-grid">
        {groups.map((g) => {
          const list = members.filter((m) => m.groupId === g.id);
          const full = g.memberCount >= g.capacity;
          const mine = me.groupId === g.id;
          return (
            <div key={g.id} className={`group-card ${mine ? 'mine' : ''} ${full ? 'full' : ''}`}>
              <div className="row between">
                <h3>{g.name}</h3>
                <span className="count">{g.memberCount} / {g.capacity}</span>
              </div>
              <div className="bar"><div style={{ width: `${Math.min(100, (g.memberCount / g.capacity) * 100)}%` }} /></div>
              <ul className="names">
                {list.map((m) => <li key={m.id}>{m.name}{m.id === user.uid && '（我）'}</li>)}
                {list.length === 0 && <li className="muted">尚無成員</li>}
              </ul>
              {open && !mine && (
                <button
                  type="button"
                  className="btn primary block"
                  disabled={full || !!busyGroup}
                  onClick={() => choose(g.id)}
                >
                  {busyGroup === g.id ? '處理中…' : full ? '已額滿' : me.groupId ? '換到這組' : '加入這組'}
                </button>
              )}
              {mine && <div className="mine-tag">✓ 我的組別</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
