import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '../AuthContext';
import {
  addGroups, autoAssign, deleteActivity, deleteGroup, exportCsv, isActivityOpen,
  joinUrl, moveMember, removeMember, updateActivity, updateGroup,
} from '../lib/db';
import { useActivity, useNow, formatTime } from '../lib/hooks';
import { errorMessage } from '../lib/errors';
import Loading from '../components/Loading';

// datetime-local 需要的格式：YYYY-MM-DDTHH:mm（本地時間）
function toLocalInput(ts) {
  if (!ts) return '';
  const d = ts.toDate();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function MemberRow({ m, groups, onMove, onRemove, busy }) {
  return (
    <li className="member-row">
      <span className="grow">
        {m.name} <span className="muted small">{m.studentId}</span>
      </span>
      <select
        value={m.groupId || ''}
        onChange={(e) => onMove(m.id, e.target.value || null)}
        disabled={busy}
        aria-label={`移動 ${m.name}`}
      >
        <option value="">未分組</option>
        {groups.map((g) => (
          <option key={g.id} value={g.id} disabled={g.id !== m.groupId && g.memberCount >= g.capacity}>
            {g.name}（{g.memberCount}/{g.capacity}）
          </option>
        ))}
      </select>
      <button type="button" className="btn ghost small danger" onClick={() => onRemove(m)} disabled={busy} title="移出活動">✕</button>
    </li>
  );
}

function GroupCard({ aid, g, members, groups, onMove, onRemove, busy, setError }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(g.name);
  const [capacity, setCapacity] = useState(g.capacity);

  const save = async () => {
    const cap = Number(capacity);
    if (!name.trim()) return setError('組名不能空白');
    if (!Number.isInteger(cap) || cap < 1) return setError('人數上限至少 1 人');
    if (cap < g.memberCount) return setError(`「${g.name}」目前已有 ${g.memberCount} 人，上限不能低於這個數字`);
    try {
      await updateGroup(aid, g.id, { name: name.trim(), capacity: cap });
      setEditing(false);
    } catch (e) {
      setError(errorMessage(e));
    }
    return undefined;
  };

  const remove = async () => {
    if (!window.confirm(`確定要刪除「${g.name}」嗎？`)) return;
    try {
      await deleteGroup(aid, g.id);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className={`group-card ${g.memberCount >= g.capacity ? 'full' : ''}`}>
      {editing ? (
        <div className="form compact">
          <input value={name} onChange={(e) => setName(e.target.value)} aria-label="組名" />
          <label className="small">人數上限
            <input type="number" min={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
          </label>
          <div className="row">
            <button type="button" className="btn primary small" onClick={save}>儲存</button>
            <button type="button" className="btn small" onClick={() => { setEditing(false); setName(g.name); setCapacity(g.capacity); }}>取消</button>
          </div>
        </div>
      ) : (
        <div className="row between">
          <h3>{g.name}</h3>
          <span className="row tight">
            <span className="count">{g.memberCount} / {g.capacity}</span>
            <button type="button" className="btn ghost small" onClick={() => setEditing(true)}>編輯</button>
            <button type="button" className="btn ghost small danger" onClick={remove} disabled={g.memberCount > 0} title={g.memberCount > 0 ? '組內還有成員，不能刪除' : '刪除組別'}>刪除</button>
          </span>
        </div>
      )}
      <div className="bar"><div style={{ width: `${Math.min(100, (g.memberCount / g.capacity) * 100)}%` }} /></div>
      <ul className="member-list">
        {members.map((m) => (
          <MemberRow key={m.id} m={m} groups={groups} onMove={onMove} onRemove={onRemove} busy={busy} />
        ))}
        {members.length === 0 && <li className="muted small">尚無成員</li>}
      </ul>
    </div>
  );
}

export default function Manage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { activity, groups, members, error: loadError } = useActivity(id);
  useNow();

  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCap, setNewCap] = useState(5);
  const [bulkCount, setBulkCount] = useState(1);
  const [editInfo, setEditInfo] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('');

  if (activity === undefined) return loadError ? <p className="error">{errorMessage(loadError)}</p> : <Loading />;
  if (activity === null) {
    return (
      <section className="card narrow">
        <h2>活動不存在</h2>
        <Link to="/" className="btn">回首頁</Link>
      </section>
    );
  }
  if (activity.ownerId !== user.uid) return <Navigate to={`/a/${id}`} replace />;

  const open = isActivityOpen(activity);
  const url = joinUrl(activity.joinCode);
  const ungrouped = members.filter((m) => !m.groupId || !groups.some((g) => g.id === m.groupId));
  const totalCapacity = groups.reduce((s, g) => s + g.capacity, 0);

  const run = async (fn, okMsg) => {
    setError('');
    setMsg('');
    setBusy(true);
    try {
      const r = await fn();
      if (okMsg) setMsg(typeof okMsg === 'function' ? okMsg(r) : okMsg);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const onMove = (uid, gid) => run(() => moveMember(id, uid, gid, { asOwner: true }));
  const onRemove = (m) => {
    if (!window.confirm(`確定要把 ${m.name} 移出這個活動嗎？`)) return;
    run(() => removeMember(id, m.id), `已將 ${m.name} 移出活動`);
  };

  const toggleLock = () => {
    if (activity.status === 'open') {
      run(() => updateActivity(id, { status: 'locked' }), '已鎖定，學生不能再選組或換組');
    } else {
      run(() => updateActivity(id, { status: 'open' }), '已重新開放選組');
    }
  };

  const startEditInfo = () => {
    setTitle(activity.title);
    setDescription(activity.description || '');
    setDeadline(toLocalInput(activity.deadline));
    setEditInfo(true);
  };

  const saveInfo = () => {
    if (!title.trim()) return setError('活動名稱不能空白');
    return run(async () => {
      await updateActivity(id, {
        title: title.trim(),
        description: description.trim(),
        deadline: deadline ? Timestamp.fromDate(new Date(deadline)) : null,
      });
      setEditInfo(false);
    }, '已儲存活動資訊');
  };

  const addOne = (e) => {
    e.preventDefault();
    const cap = Number(newCap);
    const name = newName.trim() || `第 ${groups.length + 1} 組`;
    if (!Number.isInteger(cap) || cap < 1) return setError('人數上限至少 1 人');
    return run(async () => {
      await addGroups(id, [{ name, capacity: cap }], groups.length);
      setNewName('');
    }, `已新增「${name}」`);
  };

  const addBulk = () => {
    const n = Number(bulkCount);
    const cap = Number(newCap);
    if (!Number.isInteger(n) || n < 1 || n > 50) return setError('一次可以新增 1 到 50 組');
    if (!Number.isInteger(cap) || cap < 1) return setError('人數上限至少 1 人');
    const start = groups.length;
    const list = Array.from({ length: n }, (_, i) => ({ name: `第 ${start + i + 1} 組`, capacity: cap }));
    return run(() => addGroups(id, list, start), `已新增 ${n} 組`);
  };

  const doAutoAssign = () => {
    if (open && !window.confirm('活動還在開放中，建議先鎖定再自動補位。仍要繼續嗎？')) return;
    run(() => autoAssign(id), (r) => (r.remaining > 0
      ? `已分配 ${r.assigned} 人，還有 ${r.remaining} 人因為名額不足沒有分到，請增加組別或提高上限`
      : `已分配 ${r.assigned} 人`));
  };

  const doDelete = () => {
    if (!window.confirm(`確定要刪除活動「${activity.title}」嗎？所有組別與成員資料都會刪除，無法復原。`)) return;
    run(async () => {
      await deleteActivity(id, activity.joinCode);
      navigate('/', { replace: true });
    });
  };

  return (
    <div className="stack">
      <section className="card">
        {editInfo ? (
          <div className="form">
            <label>活動名稱
              <input value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label>說明
              <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </label>
            <label>選組截止時間（留空 = 不設截止）
              <input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </label>
            <div className="row">
              <button type="button" className="btn primary" onClick={saveInfo} disabled={busy}>儲存</button>
              <button type="button" className="btn" onClick={() => setEditInfo(false)}>取消</button>
            </div>
          </div>
        ) : (
          <>
            <div className="row between wrap">
              <h2>{activity.title}</h2>
              {open ? <span className="badge open">開放選組</span> : <span className="badge closed">{activity.status === 'locked' ? '已鎖定' : '已截止'}</span>}
            </div>
            {activity.description && <p className="desc">{activity.description}</p>}
            <p className="muted">
              截止時間：{activity.deadline ? formatTime(activity.deadline) : '未設定（手動鎖定）'}
            </p>
            <div className="row wrap">
              <button type="button" className={`btn ${activity.status === 'open' ? 'warn' : 'primary'}`} onClick={toggleLock} disabled={busy}>
                {activity.status === 'open' ? '🔒 鎖定選組' : '🔓 重新開放'}
              </button>
              <button type="button" className="btn" onClick={startEditInfo}>編輯活動資訊</button>
              <button type="button" className="btn" onClick={() => exportCsv(activity, groups, members)} disabled={!members.length}>匯出名單 CSV</button>
              <button type="button" className="btn ghost danger" onClick={doDelete} disabled={busy}>刪除活動</button>
            </div>
          </>
        )}
        {error && <p className="error">{error}</p>}
        {msg && <p className="success">{msg}</p>}
      </section>

      <section className="card share">
        <div className="share-info">
          <h3>邀請學生加入</h3>
          <p className="muted small">活動代碼</p>
          <div className="big-code">{activity.joinCode}</div>
          <div className="row wrap">
            <input className="grow" readOnly value={url} onFocus={(e) => e.target.select()} />
            <button type="button" className="btn small" onClick={() => navigator.clipboard?.writeText(url).then(() => setMsg('已複製連結'))}>複製連結</button>
            <button type="button" className="btn small" onClick={() => setShowQr(true)}>全螢幕 QR Code</button>
          </div>
        </div>
        <QRCodeSVG value={url} size={140} />
      </section>

      <section className="card">
        <div className="stats">
          <div><strong>{members.length}</strong><span>已加入</span></div>
          <div><strong>{members.length - ungrouped.length}</strong><span>已選組</span></div>
          <div><strong>{ungrouped.length}</strong><span>未選組</span></div>
          <div><strong>{totalCapacity}</strong><span>總名額</span></div>
        </div>
      </section>

      <section className="card">
        <div className="row between wrap">
          <h3>未選組（{ungrouped.length}）</h3>
          <button type="button" className="btn primary small" onClick={doAutoAssign} disabled={busy || !ungrouped.length || !groups.length}>
            🎲 自動補位
          </button>
        </div>
        <p className="muted small">自動補位會把未選組的人隨機分進還有名額的組，優先補人數最少的組。</p>
        <ul className="member-list">
          {ungrouped.map((m) => (
            <MemberRow key={m.id} m={m} groups={groups} onMove={onMove} onRemove={onRemove} busy={busy} />
          ))}
          {ungrouped.length === 0 && <li className="muted small">沒有未選組的人</li>}
        </ul>
      </section>

      <section className="card">
        <h3>組別管理</h3>
        <form onSubmit={addOne} className="row wrap add-group">
          <input className="grow" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={`組名（預設：第 ${groups.length + 1} 組）`} />
          <label className="row tight small">上限
            <input type="number" min={1} value={newCap} onChange={(e) => setNewCap(e.target.value)} className="num" />
            人
          </label>
          <button type="submit" className="btn primary small" disabled={busy}>新增一組</button>
          <span className="row tight small">
            或一次新增
            <input type="number" min={1} max={50} value={bulkCount} onChange={(e) => setBulkCount(e.target.value)} className="num" />
            組
            <button type="button" className="btn small" onClick={addBulk} disabled={busy}>批次新增</button>
          </span>
        </form>
      </section>

      {groups.length === 0 && <p className="muted center">還沒有組別，請在上方新增。</p>}
      <div className="group-grid">
        {groups.map((g) => (
          <GroupCard
            key={g.id}
            aid={id}
            g={g}
            groups={groups}
            members={members.filter((m) => m.groupId === g.id)}
            onMove={onMove}
            onRemove={onRemove}
            busy={busy}
            setError={setError}
          />
        ))}
      </div>

      {showQr && (
        <div className="qr-modal" onClick={() => setShowQr(false)} role="presentation">
          <div className="qr-box">
            <h2>{activity.title}</h2>
            <QRCodeSVG value={url} size={360} />
            <div className="big-code">{activity.joinCode}</div>
            <p className="muted">掃描 QR Code，或到首頁輸入活動代碼</p>
            <p className="muted small">（點任意處關閉）</p>
          </div>
        </div>
      )}
    </div>
  );
}
