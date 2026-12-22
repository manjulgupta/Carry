import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useCarry } from './context/CarryContext';
import LandingPage from './pages/LandingPage';
import MainPage from './pages/MainPage';
import LogPage from './pages/LogPage';
import TracksPage from './pages/TracksPage';
import HistoryPage from './pages/HistoryPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import DriveToast from './components/DriveToast';
import InstallAppNudge from './components/InstallAppNudge';
import NotificationSheet from './components/NotificationSheet';
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react';

const bootParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
let initialRef = bootParams?.get('ref') || bootParams?.get('utm_source') || null;

function mapRefToPagePath(event: BeforeSendEvent): BeforeSendEvent {
  try {
    const url = new URL(event.url);
    const rawRef = url.searchParams.get('ref') || url.searchParams.get('utm_source') || initialRef;
    initialRef = null;
    if (rawRef) {
      const slug = rawRef.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 36);
      if (slug) {
        url.pathname = `/via/${slug}`;
        url.search = '';
        return { ...event, url: url.toString() };
      }
    }
  } catch {
    // Fall back to default pageview URL
  }
  return event;
}

function LandingRoute() {
  const { isAuthenticated } = useCarry();
  return isAuthenticated ? <Navigate to="/app" replace /> : <LandingPage />;
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useCarry();
  return isAuthenticated ? <>{children}</> : <Navigate to="/" replace />;
}

export default function App() {
  return <div className="relative mx-auto min-h-[100dvh] w-full max-w-[430px] bg-[#FAF9F6] shadow-sm dark:bg-[#0B0C0E]">
    <DriveToast />
    <div className="pointer-events-none fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-[398px] -translate-x-1/2 flex-col gap-2">
      <InstallAppNudge />
      <NotificationSheet />
    </div>
    <Routes>
      <Route path="/" element={<LandingRoute />} />
      <Route path="/app" element={<ProtectedRoute><MainPage /></ProtectedRoute>} />
      <Route path="/log/:date" element={<ProtectedRoute><LogPage /></ProtectedRoute>} />
      <Route path="/history" element={<ProtectedRoute><HistoryPage /></ProtectedRoute>} />
      <Route path="/tracks" element={<ProtectedRoute><TracksPage /></ProtectedRoute>} />
      <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    <Analytics beforeSend={mapRefToPagePath} />
  </div>;
}
