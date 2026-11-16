import { Outlet, Route, Routes } from 'react-router-dom';

import { RequireRole } from './components/auth/RequireRole';
import { Footer } from './components/layout/Footer';
import { Header } from './components/layout/Header';
import { RegisterPage } from './features/auth/RegisterPage';
import { SignInPage } from './features/auth/SignInPage';
import { CatererProfilePage } from './features/discovery/CatererProfilePage';
import { DiscoveryPage } from './features/discovery/DiscoveryPage';
import { EventsPage } from './features/events/EventsPage';
import { LandingPage } from './features/landing/LandingPage';
import { NotFoundPage } from './features/not-found/NotFoundPage';
import { ResultsPage } from './features/results/ResultsPage';
import { WizardPage } from './features/wizard/WizardPage';
import { AgreementsPage } from './features/workflow/AgreementsPage';
import { EnquiriesListPage } from './features/workflow/EnquiriesListPage';
import { EnquiryDetailPage } from './features/workflow/EnquiryDetailPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { AdminDashboard } from './features/admin/AdminDashboard';
import { BusinessProfileEditor } from './features/caterer/BusinessProfileEditor';

function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/discover" element={<DiscoveryPage />} />
        <Route path="/caterers/:id" element={<CatererProfilePage />} />
        <Route path="/signin" element={<SignInPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/events"
          element={
            <RequireRole role={['CUSTOMER', 'CATERER']}>
              <EventsPage />
            </RequireRole>
          }
        />
        <Route
          path="/events/new"
          element={
            <RequireRole role={['CUSTOMER', 'CATERER']}>
              <WizardPage />
            </RequireRole>
          }
        />
        <Route
          path="/events/:id/edit"
          element={
            <RequireRole role={['CUSTOMER', 'CATERER']}>
              <WizardPage />
            </RequireRole>
          }
        />
        <Route
          path="/events/:id/results"
          element={
            <RequireRole role={['CUSTOMER', 'CATERER']}>
              <ResultsPage />
            </RequireRole>
          }
        />
        <Route
          path="/enquiries"
          element={
            <RequireRole role={['CUSTOMER', 'CATERER']}>
              <EnquiriesListPage />
            </RequireRole>
          }
        />
        <Route
          path="/enquiries/:id"
          element={
            <RequireRole role={['CUSTOMER', 'CATERER']}>
              <EnquiryDetailPage />
            </RequireRole>
          }
        />
        <Route
          path="/agreements"
          element={
            <RequireRole role={['CUSTOMER', 'CATERER']}>
              <AgreementsPage />
            </RequireRole>
          }
        />
        <Route
          path="/dashboard"
          element={
            <RequireRole role={['CUSTOMER', 'CATERER', 'ADMIN']}>
              <DashboardPage />
            </RequireRole>
          }
        />
        <Route
          path="/caterer/profile"
          element={
            <RequireRole role="CATERER">
              <BusinessProfileEditor />
            </RequireRole>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireRole role="ADMIN">
              <AdminDashboard />
            </RequireRole>
          }
        />
        <Route
          path="/admin/moderation"
          element={
            <RequireRole role="ADMIN">
              <AdminDashboard />
            </RequireRole>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
