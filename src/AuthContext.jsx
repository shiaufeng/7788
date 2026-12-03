import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = 讀取中, null = 未登入
  const [profile, setProfile] = useState(null);
  const [, setTick] = useState(0);

  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u)), []);

  const verified = !!user && user.emailVerified;

  // 已驗證的使用者：確保 users/{uid} 存在，並即時監聽個人資料
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setProfile(null);
      return undefined;
    }
    const ref = doc(db, 'users', user.uid);
    let unsub = () => {};
    let cancelled = false;
    (async () => {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          name: user.displayName || '',
          studentId: '',
          email: user.email || '',
          provider: user.providerData[0]?.providerId || 'password',
          createdAt: serverTimestamp(),
        });
      }
      if (!cancelled) {
        unsub = onSnapshot(ref, (s) => setProfile(s.exists() ? { id: s.id, ...s.data() } : null));
      }
    })().catch((e) => console.error(e));
    return () => {
      cancelled = true;
      unsub();
    };
  }, [user, verified]);

  // Email 驗證完成後，重新載入使用者並更新 token（讓安全規則看到 email_verified = true）
  const refreshUser = useCallback(async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    setUser(auth.currentUser);
    setTick((t) => t + 1);
    return auth.currentUser.emailVerified;
  }, []);

  const logout = useCallback(() => signOut(auth), []);

  return (
    <AuthContext.Provider value={{ user, profile, verified, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
