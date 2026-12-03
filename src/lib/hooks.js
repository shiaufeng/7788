import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';

/** 即時監聽一個活動的主資料、組別、成員 */
export function useActivity(aid, { withChildren = true } = {}) {
  const [activity, setActivity] = useState(undefined); // undefined = 載入中, null = 不存在
  const [groups, setGroups] = useState([]);
  const [members, setMembers] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => onSnapshot(
    doc(db, 'activities', aid),
    (s) => setActivity(s.exists() ? { id: s.id, ...s.data() } : null),
    (e) => setError(e),
  ), [aid]);

  useEffect(() => {
    if (!withChildren) return undefined;
    const u1 = onSnapshot(
      query(collection(db, 'activities', aid, 'groups'), orderBy('order')),
      (s) => setGroups(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => setError(e),
    );
    const u2 = onSnapshot(
      collection(db, 'activities', aid, 'members'),
      (s) => setMembers(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => setError(e),
    );
    return () => { u1(); u2(); };
  }, [aid, withChildren]);

  return { activity, groups, members, error };
}

/** 每 30 秒更新一次，讓截止時間到了畫面會自動變成「已截止」 */
export function useNow(interval = 30000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(t);
  }, [interval]);
  return now;
}

export function formatTime(ts) {
  if (!ts) return '';
  const d = ts.toDate ? ts.toDate() : ts;
  return d.toLocaleString('zh-TW', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  });
}
