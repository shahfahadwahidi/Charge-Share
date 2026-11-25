import { type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppViewProvider } from '@/hooks/use-app-view';
import { AppShell } from '@/layouts/app-shell';
import { AuthLayout } from '@/layouts/auth-layout';
import { LoginPage, SignupPage } from '@/pages/auth-placeholder';
import ExplorePage from '@/pages/explore';
import BookingsPage from '@/pages/bookings';
import HistoryPage from '@/pages/history';
import OwnerDashboardPage from '@/pages/owner-dashboard';
import OwnerChargersPage from '@/pages/owner-chargers';
import OwnerNegotiationsPage from '@/pages/owner-negotiations';
import OwnerEarningsPage from '@/pages/owner-earnings';
import ProfilePage from '@/pages/profile';
import NotFound from '@/pages/not-found';

function Safe({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/explore" replace />} />
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
      </Route>
      <Route element={<AppShell />}>
        <Route path="/explore" element={<Safe><ExplorePage /></Safe>} />
        <Route path="/bookings" element={<Safe><BookingsPage /></Safe>} />
        <Route path="/history" element={<Safe><HistoryPage /></Safe>} />
        <Route path="/owner" element={<Navigate to="/owner/dashboard" replace />} />
        <Route path="/owner/dashboard" element={<Safe><OwnerDashboardPage /></Safe>} />
        <Route path="/owner/chargers" element={<Safe><OwnerChargersPage /></Safe>} />
        <Route path="/owner/negotiations" element={<Safe><OwnerNegotiationsPage /></Safe>} />
        <Route path="/owner/earnings" element={<Safe><OwnerEarningsPage /></Safe>} />
        <Route path="/profile" element={<Safe><ProfilePage /></Safe>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

function App() {
  return (
    <TooltipProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
        <AppViewProvider>
          <AppRoutes />
        </AppViewProvider>
      </BrowserRouter>
      <Toaster />
    </TooltipProvider>
  );
}

export default App;
