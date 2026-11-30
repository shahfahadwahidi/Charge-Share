import { type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppViewProvider } from '@/hooks/use-app-view';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { AppShell } from '@/layouts/app-shell';
import { AuthLayout } from '@/layouts/auth-layout';
import { LoginPage, SignupPage } from '@/pages/auth-placeholder';
import ExplorePage from '@/pages/explore';
import BookingsPage from '@/pages/bookings';
import BookingDetailPage from '@/pages/booking-detail';
import ChargingSessionPage from '@/pages/charging-session';
import HistoryPage from '@/pages/history';
import OwnerDashboardPage from '@/pages/owner-dashboard';
import OwnerChargersPage from '@/pages/owner-chargers';
import OwnerNegotiationsPage from '@/pages/owner-negotiations';
import OwnerEarningsPage from '@/pages/owner-earnings';
import ProfilePage from '@/pages/profile';
import NotFound from '@/pages/not-found';
import ChargerDetailPage from '@/pages/charger-detail';
import { AiChatWidget } from '@/components/ai-chat-widget';

function Safe({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
}

function AppRoutes() {
  const { profile, loading } = useAuth();
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/explore" replace />} />
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
      </Route>
      <Route element={loading ? <div className="min-h-[100dvh] bg-background p-6 md:pl-72" aria-label="Loading account" data-testid="loading-session">
        <div className="mx-auto grid max-w-5xl gap-6 pt-8">
          <div className="h-3 w-24 animate-pulse rounded bg-muted" />
          <div className="h-9 w-72 animate-pulse rounded bg-muted" />
          <div className="h-36 animate-pulse rounded-xl border border-border bg-card" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((item) => <div key={item} className="h-48 animate-pulse rounded-xl border border-border bg-card" />)}</div>
        </div>
      </div> : profile ? <AppShell /> : <Navigate to="/login" replace />}>
        <Route path="/explore" element={<Safe><ExplorePage /></Safe>} />
        <Route path="/chargers/:id" element={<Safe><ChargerDetailPage /></Safe>} />
        <Route path="/bookings" element={<Safe><BookingsPage /></Safe>} />
        <Route path="/bookings/:id/session" element={<Safe><ChargingSessionPage /></Safe>} />
        <Route path="/bookings/:id" element={<Safe><BookingDetailPage /></Safe>} />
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
          <AuthProvider>
            <AppRoutes />
            <AiChatWidget />
          </AuthProvider>
        </AppViewProvider>
      </BrowserRouter>
      <Toaster />
    </TooltipProvider>
  );
}

export default App;
