import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { LoadingScreen } from '@/components/common/LoadingScreen';
import LandingPage from '@/pages/public/LandingPage';
import NotFoundPage from '@/pages/public/NotFoundPage';
import { LoginPage } from '@/pages/auth/LoginPage'; // <-- Importer la page de connexion unifiée

const StudentSpace = lazy(() => import('@/pages/student/StudentSpace'));
const MerchantSpace = lazy(() => import('@/pages/merchant/MerchantSpace'));
const AdminSpace = lazy(() => import('@/pages/admin/AdminSpace'));
const AssociationSpace = lazy(() => import('@/pages/association/AssociationSpace'));

export default function AppRoutes() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} /> {/* <-- Route de connexion */}
        <Route path="/student/*" element={<StudentSpace />} />
        <Route path="/merchant/*" element={<MerchantSpace />} />
        <Route path="/admin/*" element={<AdminSpace />} />
        <Route path="/association/*" element={<AssociationSpace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}