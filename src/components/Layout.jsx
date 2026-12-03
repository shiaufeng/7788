import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Layout() {
  const { profile, user, logout } = useAuth();
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">分組系統</Link>
        <nav>
          <Link to="/profile" className="who">{profile?.name || user?.email}</Link>
          <button type="button" className="btn ghost small" onClick={logout}>登出</button>
        </nav>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
