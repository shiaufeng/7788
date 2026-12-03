import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import Loading from './Loading';

// 未登入 → 登入頁；Email 尚未驗證 → 驗證頁；都通過才顯示內容
export default function RequireAuth({ children }) {
  const { user, verified, profile } = useAuth();
  const location = useLocation();
  const next = encodeURIComponent(location.pathname + location.search);

  if (user === undefined) return <Loading />;
  if (!user) return <Navigate to={`/login?next=${next}`} replace />;
  if (!verified) return <Navigate to={`/verify-email?next=${next}`} replace />;
  if (!profile) return <Loading />;
  return children;
}
