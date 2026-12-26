import { useState } from 'react';
import { BrandEmblem } from './components/BrandMark';
import { EmergencyHelpPage, EmergencySupportBanner } from './components/EmergencySupport';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { RouteGuard } from './components/RouteGuard';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { AdminPortalPage } from './pages/AdminPortalPage';
import { AdminPasswordSetupPage } from './pages/AdminPasswordSetupPage';
import { AdminProviderApplicationsPage } from './pages/AdminProviderApplicationsPage';
import { AuthPage } from './pages/AuthPage';
import { CitizenDashboardPage } from './pages/CitizenDashboardPage';
import { HomePage } from './pages/HomePage';
import { LegalPage } from './pages/LegalPage';
import { ProviderApplyPage } from './pages/ProviderApplyPage';
import { ProviderInvitationsPage } from './pages/ProviderInvitationsPage';
import { ProviderPortalPage } from './pages/ProviderPortalPage';
import { ProvidersPage } from './pages/ProvidersPage';
import { ServicesPage } from './pages/ServicesPage';
import { Link, RouterProvider, useRouter } from './routes/RouterContext';

function NotFoundView() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-4">
      <BrandEmblem className="mx-auto h-10 w-10" />
      <h1 className="font-serif text-3xl font-semibold text-ink">404</h1>
      <p className="text-sm text-ink-muted">{t.common.noData}</p>
      <Link
        to="/"
        className="inline-flex h-10 items-center rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover"
      >
        {t.common.backHome}
      </Link>
    </div>
  );
}

function AppShell() {
  const { pathname } = useRouter();
  const { accountKind, mustChangeAdminPassword } = useAuth();
  const [showEmergencyBanner, setShowEmergencyBanner] = useState(true);
  const staffArea = accountKind === 'admin' || accountKind === 'provider' || accountKind === 'provider_invitation_pending' || pathname.startsWith('/admin') || pathname.startsWith('/portal/provider') || pathname.startsWith('/provider/') || pathname === '/auth/admin';
  const showCitizenEmergencyBanner = showEmergencyBanner && !staffArea;

  const renderPage = () => {
    if (accountKind === 'admin' && mustChangeAdminPassword) {
      return <AdminPasswordSetupPage />;
    }
    if (pathname === '/admin/password-setup') {
      return <NotFoundView />;
    }
    switch (pathname) {
      case '/':
        return <HomePage />;
      case '/providers':
        return <ProvidersPage />;
      case '/services':
        return <ServicesPage />;
      case '/emergency':
        return <EmergencyHelpPage />;
      case '/auth':
      case '/auth/citizen':
        return <AuthPage initialPortal="citizen" />;
      case '/auth/provider':
        return <AuthPage initialPortal="provider" />;
      case '/auth/admin':
        return <AuthPage initialPortal="admin" />;
      case '/auth/reset-password':
        return <AuthPage initialPortal="citizen" />;
      case '/apply/provider':
        return <ProviderApplyPage />;
      case '/provider/invitations':
        return <ProviderInvitationsPage />;
      case '/dashboard':
      case '/dashboard/citizen':
        return (
          <RouteGuard requiredRole="citizen">
            <CitizenDashboardPage />
          </RouteGuard>
        );
      case '/portal/provider':
        return (
          <RouteGuard requiredRole="provider">
            <ProviderPortalPage />
          </RouteGuard>
        );
      case '/admin/provider-applications':
        return (
          <RouteGuard requiredRole="admin">
            <AdminProviderApplicationsPage />
          </RouteGuard>
        );
      case '/admin':
        return (
          <RouteGuard requiredRole="admin">
            <AdminPortalPage />
          </RouteGuard>
        );
      case '/privacy':
        return <LegalPage doc="privacy" />;
      case '/terms':
        return <LegalPage doc="terms" />;
      case '/accessibility':
        return <LegalPage doc="accessibility" />;
      default:
        return <NotFoundView />;
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <Header />
      <div className={showCitizenEmergencyBanner ? 'flex-1 pb-24' : 'flex-1'}>{renderPage()}</div>
      <Footer />
      {showCitizenEmergencyBanner && <EmergencySupportBanner onDismiss={() => setShowEmergencyBanner(false)} />}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <RouterProvider>
            <AppShell />
          </RouterProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
