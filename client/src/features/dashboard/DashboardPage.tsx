import { useAuth } from '../../lib/auth';
import { AdminDashboard } from '../admin/AdminDashboard';
import { CatererDashboard } from './CatererDashboard';
import { CustomerDashboard } from './CustomerDashboard';

export function DashboardPage() {
  const { user } = useAuth();

  if (user?.role === 'ADMIN') {
    return <AdminDashboard />;
  }

  if (user?.role === 'CATERER') {
    return <CatererDashboard />;
  }

  return <CustomerDashboard />;
}
