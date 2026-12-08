import { Navigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

const roleToPath: Record<string, string> = {
  student: '/student/home',
  merchant: '/merchant/dashboard',
  admin: '/admin/dashboard',
  association: '/association/home',
};

export function RoleBasedRedirect() {
  const { user, status } = useAuth();

  if (status === 'loading') {
    return <div className="flex items-center justify-center h-screen">Chargement...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const path = roleToPath[user.role] || '/student/home';
  return <Navigate to={path} replace />;
}