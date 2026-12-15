import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './components/AuthProvider';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { IncomePage } from './pages/IncomePage';
import { LoginPage } from './pages/LoginPage';
import { MembersPage } from './pages/MembersPage';
import { SetupPage } from './pages/SetupPage';

function ProtectedRoutes() {
  const { status } = useAuth();
  if (!status) {
    return null;
  }
  if (!status.authenticated) {
    return <Navigate to="/login" replace />;
  }
  if (status.mustSetCredentials) {
    return <Navigate to="/setup" replace />;
  }
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}

export function App() {
  const { status } = useAuth();

  if (!status) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <p className="auth-brand">家庭账本 · Family Ledger</p>
          <p className="muted">正在连接本机服务…</p>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={
          status.authenticated && !status.mustSetCredentials ? (
            <Navigate to="/" replace />
          ) : (
            <LoginPage />
          )
        }
      />
      <Route
        path="/setup"
        element={
          !status.authenticated ? (
            <Navigate to="/login" replace />
          ) : status.mustSetCredentials ? (
            <SetupPage />
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
      <Route element={<ProtectedRoutes />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/members" element={<MembersPage />} />
        <Route path="/income" element={<IncomePage />} />
        <Route path="/expenses" element={<ExpensesPage />} />
      </Route>
      <Route path="*" element={<Navigate to={status.authenticated ? '/' : '/login'} replace />} />
    </Routes>
  );
}
