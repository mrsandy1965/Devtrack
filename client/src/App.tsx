import { lazy, ReactNode, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import CommandPalette from './components/CommandPalette';
import ErrorBoundary from './components/ErrorBoundary';
import Sidebar from './components/Sidebar';
import Toaster from './components/Toaster';
import LandingPage from './pages/LandingPage';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage'));
const LegalPage = lazy(() => import('./pages/LegalPage'));
const PublicProfilePage = lazy(() => import('./pages/PublicProfilePage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const HabitsPage = lazy(() => import('./pages/HabitsPage'));
const InternshipsPage = lazy(() => import('./pages/InternshipsPage'));
const FocusPage = lazy(() => import('./pages/FocusPage'));
const GitHubPage = lazy(() => import('./pages/GitHubPage'));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage'));
const BoardPage = lazy(() => import('./pages/BoardPage'));
const IssuesPage = lazy(() => import('./pages/IssuesPage'));
const CyclesPage = lazy(() => import('./pages/CyclesPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

const Loading = () => <div className="loading-screen"><div className="loader" /></div>;

function AppShell({ children }: { children: ReactNode }) {
  const [showPalette, setShowPalette] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setShowPalette((prev) => !prev);
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  return (
    <div className="app-layout">
      <Sidebar onOpenPalette={() => setShowPalette(true)} />
      <main className="main-content"><Suspense fallback={<Loading />}>{children}</Suspense></main>
      {showPalette && <CommandPalette onClose={() => setShowPalette(false)} />}
    </div>
  );
}

function Private({ children }: { children: ReactNode }) {
  const { user, loading, offline } = useAuth();
  if (loading) return <Loading />;
  if (offline) return (
    <div className="loading-screen">
      <div className="empty-state">
        <div className="empty-state-text">Can't reach the server right now. You're still signed in.</div>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>Try again</button>
      </div>
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  return <AppShell>{children}</AppShell>;
}

/** Pages for signed-out visitors: anyone signed in goes straight to the app. */
function Guest({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  return user ? <Navigate to="/dashboard" replace /> : children;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<Guest><LandingPage /></Guest>} />
              <Route path="/login" element={<Guest><LoginPage /></Guest>} />
              <Route path="/register" element={<Guest><RegisterPage /></Guest>} />
              <Route path="/forgot-password" element={<Guest><ForgotPasswordPage /></Guest>} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />
              <Route path="/terms" element={<LegalPage page="terms" />} />
              <Route path="/privacy" element={<LegalPage page="privacy" />} />
              <Route path="/refunds" element={<LegalPage page="refunds" />} />
              <Route path="/u/:slug" element={<PublicProfilePage />} />

              <Route path="/dashboard" element={<Private><DashboardPage /></Private>} />
              <Route path="/habits" element={<Private><HabitsPage /></Private>} />
              <Route path="/internships" element={<Private><InternshipsPage /></Private>} />
              <Route path="/focus" element={<Private><FocusPage /></Private>} />
              <Route path="/github" element={<Private><GitHubPage /></Private>} />
              <Route path="/projects" element={<Private><ProjectsPage /></Private>} />
              <Route path="/projects/:id/board" element={<Private><BoardPage /></Private>} />
              <Route path="/projects/:id/issues" element={<Private><IssuesPage /></Private>} />
              <Route path="/projects/:id/cycles" element={<Private><CyclesPage /></Private>} />
              <Route path="/settings" element={<Private><SettingsPage /></Private>} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <Toaster />
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
