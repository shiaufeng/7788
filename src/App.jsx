import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import RequireAuth from './components/RequireAuth';
import Login from './pages/Login';
import VerifyEmail from './pages/VerifyEmail';
import Home from './pages/Home';
import Profile from './pages/Profile';
import NewActivity from './pages/NewActivity';
import Manage from './pages/Manage';
import Join from './pages/Join';
import StudentActivity from './pages/StudentActivity';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route path="/" element={<Home />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/new" element={<NewActivity />} />
        <Route path="/join/:code" element={<Join />} />
        <Route path="/a/:id" element={<StudentActivity />} />
        <Route path="/a/:id/manage" element={<Manage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
