import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { SUPABASE_CONFIG } from '../lib/supabaseClient';
import { Link } from '../routes/RouterContext';
import { BackendNotice } from './BackendNotice';
import { BrandLogo } from './BrandMark';

export function RouteGuard({
  requiredRole,
  children,
}: {
  requiredRole: 'citizen' | 'provider' | 'admin';
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  const {
    loading,
    user,
    accountKind,
    citizenProfile,
    activeProviderMembership,
    isActiveAdminFlag,
    adminRole,
    isRecoverySession,
    isIncompleteRegistration,
  } = useAuth();

  if (!SUPABASE_CONFIG.isLiveEnabled) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <BackendNotice title={t.common.unavailableFeature} body={t.common.liveDisabledNotice} />
        <div className="mt-6">
          <Link
            to="/auth/citizen"
            className="inline-flex h-10 items-center rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover"
          >
            {t.nav.signIn}
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-sm text-ink-muted sm:px-6">{t.common.loading}</div>
    );
  }

  if (!user || accountKind === 'anonymous') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <div className="rounded-lg border border-border bg-card p-6 space-y-4">
          <BrandLogo size="sm" alt={t.meta.brandName} />
          <h1 className="font-serif text-2xl font-semibold text-ink">{t.auth.title}</h1>
          <p className="text-sm leading-relaxed text-ink-muted">{t.auth.subtitle}</p>
          <Link
            to="/auth/citizen"
            className="inline-flex h-10 items-center rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover"
          >
            {t.nav.signIn}
          </Link>
        </div>
      </div>
    );
  }

  // Block recovery sessions from ever entering private dashboards
  if (isRecoverySession || accountKind === 'recovery_session') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <BackendNotice title={t.auth.tabRecovery} body={t.auth.recoverySessionWarning} />
        <div className="mt-5">
          <Link
            to="/auth/citizen"
            className="inline-flex h-10 items-center rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover"
          >
            {t.auth.returnToLogin}
          </Link>
        </div>
      </div>
    );
  }

  // Block incomplete registration sessions from entering private dashboards
  if (isIncompleteRegistration || accountKind === 'incomplete_registration') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <BackendNotice title={t.auth.tabRegister} body={t.auth.incompleteSessionWarning} />
        <div className="mt-5">
          <Link
            to="/auth/citizen"
            className="inline-flex h-10 items-center rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover"
          >
            {t.auth.completeRegistrationButton}
          </Link>
        </div>
      </div>
    );
  }

  if (requiredRole === 'citizen') {
    if (accountKind !== 'citizen' || !citizenProfile) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
          <BackendNotice
            title={t.citizenDashboard.title}
            body={
              accountKind === 'unassigned'
                ? t.auth.incompleteSessionWarning
                : t.auth.roleConflictCitizenGuard
            }
          />
          <div className="mt-5">
            <Link
              to={
                accountKind === 'provider'
                  ? '/portal/provider'
                  : accountKind === 'admin'
                    ? '/admin'
                    : '/auth/citizen'
              }
              className="inline-flex h-10 items-center rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              {t.common.backHome}
            </Link>
          </div>
        </div>
      );
    }
    return <>{children}</>;
  }

  if (requiredRole === 'provider') {
    if (accountKind !== 'provider' || !activeProviderMembership) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
          <BackendNotice title={t.providerPortal.accessDeniedTitle} body={t.providerPortal.accessDeniedBody} />
          <div className="mt-5">
            <Link
              to="/"
              className="inline-flex h-10 items-center rounded-md border border-border bg-card px-5 text-sm font-medium text-ink hover:border-brand"
            >
              {t.common.backHome}
            </Link>
          </div>
        </div>
      );
    }
    return <>{children}</>;
  }

  // Fail-closed Administrator guard: requires both is_active_admin() AND verified exact admin_role
  if (requiredRole === 'admin') {
    if (accountKind !== 'admin' || !isActiveAdminFlag || !adminRole) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
          <BackendNotice
            title={t.adminPortal.failClosedTitle}
            body={t.adminPortal.failClosedBody}
          />
          <div className="mt-5">
            <Link
              to="/"
              className="inline-flex h-10 items-center rounded-md border border-border bg-card px-5 text-sm font-medium text-ink hover:border-brand"
            >
              {t.common.backHome}
            </Link>
          </div>
        </div>
      );
    }
    return <>{children}</>;
  }

  return null;
}
