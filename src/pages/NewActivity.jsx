import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { createActivity } from '../lib/db';
import { errorMessage } from '../lib/errors';

export default function NewActivity() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [groupCount, setGroupCount] = useState(6);
  const [capacity, setCapacity] = useState(5);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const n = Number(groupCount);
    const cap = Number(capacity);
    if (!title.trim()) return setError('請輸入活動名稱');
    if (!Number.isInteger(n) || n < 0 || n > 100) return setError('組數請輸入 0 到 100');
    if (n > 0 && (!Number.isInteger(cap) || cap < 1)) return setError('每組人數上限至少 1 人');
    const dl = deadline ? new Date(deadline) : null;
    if (dl && dl.getTime() <= Date.now()) return setError('截止時間必須晚於現在');

    setBusy(true);
    try {
      const groups = Array.from({ length: n }, (_, i) => ({ name: `第 ${i + 1} 組`, capacity: cap }));
      const id = await createActivity(
        { uid: user.uid, name: profile.name },
        { title, description, deadline: dl, groups },
      );
      navigate(`/a/${id}/manage`, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <section className="card narrow">
      <h2>建立活動</h2>
      <form onSubmit={submit} className="form">
        <label>活動名稱 *
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例如：資訊概論 期末報告分組" />
        </label>
        <label>說明（選填）
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="給學生看的說明，例如報告主題、注意事項" />
        </label>
        <label>選組截止時間（選填，不填就由你手動鎖定）
          <input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </label>
        <div className="row">
          <label className="grow">先建立幾組
            <input type="number" min={0} max={100} value={groupCount} onChange={(e) => setGroupCount(e.target.value)} />
          </label>
          <label className="grow">每組人數上限
            <input type="number" min={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
          </label>
        </div>
        <p className="muted small">組別會命名為「第 1 組」到「第 N 組」，建立後可以再改名、增減組別或個別調整上限。</p>
        {error && <p className="error">{error}</p>}
        <button type="submit" className="btn primary" disabled={busy}>{busy ? '建立中…' : '建立活動'}</button>
      </form>
    </section>
  );
}
