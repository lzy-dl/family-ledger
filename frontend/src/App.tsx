import { Navigate, Route, Routes } from 'react-router-dom';
import { DashboardPage } from './pages/DashboardPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { IncomePage } from './pages/IncomePage';
import { MembersPage } from './pages/MembersPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<DashboardPage />} />
      <Route path="/members" element={<MembersPage />} />
      <Route path="/income" element={<IncomePage />} />
      <Route path="/expenses" element={<ExpensesPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
