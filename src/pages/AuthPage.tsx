import React, { useEffect, useState } from 'react';
import { BackendNotice } from '../components/BackendNotice';
import { BrandLogo } from '../components/BrandMark';
import { ErrorBanner } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getSupabaseClient, SUPABASE_CONFIG } from '../lib/supabaseClient';
import { useRouter } from '../routes/RouterContext';
import {
  checkIsActiveAdmin,
  createCitizenProfile,
  fetchCitizenProfile,
  fetchProviderMemberships,
} from '../services/supabaseService';
import { formatServiceError, mapAuthError } from '../translations';
import type { LanguageCode } from '../types/database';

type AuthMode = 'login' | 'register' | 'recovery';
type PortalEntryPoint = 'citizen' | 'provider' | 'admin';

export function AuthPage({ initialPortal = 'citizen' }: { initialPortal?: PortalEntryPoint }) {
  const { t, language, setLanguage } = useLanguage();
  const { navigate } = useRouter();
  const {
    user,
    accountKind,
    isRecoverySession,
    isIncompleteRegistration,
    markRecoverySession,
    markIncompleteRegistration,
    refreshAccountRole,
    signOut,
  } = useAuth();

  const [portalEntry, setPortalEntry] = useState<PortalEntryPoint>(initialPortal);
  const [mode, setMode] = useState<AuthMode>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Unassigned Google citizen profile fields
  const [regFullName, setRegFullName] = useState('');
  const [regLanguage, setRegLanguage] = useState<LanguageCode>(language);
  const [regDistrict, setRegDistrict] = useState('');

  // Password Recovery fields
  const [recStep, setRecStep] = useState<1 | 2 | 3>(1);
  const [recEmail, setRecEmail] = useState('');
  const [recOtp, setRecOtp] = useState('');
  const [recPassword, setRecPassword] = useState('');
  const [recConfirmPassword, setRecConfirmPassword] = useState('');
  const [setupCurrentPassword, setSetupCurrentPassword] = useState('');

  useEffect(() => {
    setPortalEntry(initialPortal);
  }, [initialPortal]);

  useEffect(() => {
    if (isRecoverySession) {
      setMode('recovery');
      setRecStep(3);
    } else if (user && accountKind === 'admin_password_setup') {
      setMode('recovery');
      setRecStep(3);
    } else if (user && !isRecoverySession && !isIncompleteRegistration) {
      if (accountKind === 'admin') navigate('/admin');
      else if (accountKind === 'provider') navigate('/portal/provider');
      else if (accountKind === 'citizen') navigate('/dashboard/citizen');
    }
  }, [accountKind, isIncompleteRegistration, isRecoverySession, navigate, user]);

  const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isValidEmail(loginEmail)) {
      setError(t.auth.validation.invalidEmail);
      return;
    }
    if (!loginPassword) {
      setError(t.common.requiredField);
      return;
    }

    const client = getSupabaseClient();
    if (!client) {
      setError(t.auth.livePausedAuthNotice);
      return;
    }

    setBusy(true);
    const { error: signInErr } = await client.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword,
    });
    setBusy(false);

    if (signInErr) {
      setError(mapAuthError(signInErr, t));
      return;
    }

    markRecoverySession(false);
    markIncompleteRegistration(false);
    await refreshAccountRole();
  };

  const handleGoogleLogin = async () => {
    setError(null);
    const client = getSupabaseClient();
    if (!client) {
      setError(t.auth.livePausedAuthNotice);
      return;
    }

    setBusy(true);
    const { error: oauthErr } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/citizen`,
      },
    });
    setBusy(false);

    if (oauthErr) {
      setError(mapAuthError(oauthErr, t));
    }
  };

  const handleCompleteGoogleCitizenProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!regFullName.trim()) {
      setError(t.auth.validation.fullNameRequired);
      return;
    }
    if (!user) return;

    setBusy(true);
    // Re-verify existing roles fail-closed before creating any citizen row
    const [adminCheck, providerCheck, citizenCheck] = await Promise.all([
      checkIsActiveAdmin(),
      fetchProviderMemberships(user.id),
      fetchCitizenProfile(user.id),
    ]);

    if (adminCheck.error || providerCheck.error || citizenCheck.error) {
      setBusy(false);
      setError(t.auth.roleCheckFailedError);
      return;
    }

    if (adminCheck.data === true || (providerCheck.data && providerCheck.data.length > 0)) {
      setBusy(false);
      setError(t.auth.roleConflictCitizenGuard);
      return;
    }

    if (citizenCheck.data) {
      setBusy(false);
      await refreshAccountRole();
      return;
    }

    const res = await createCitizenProfile({
      id: user.id,
      full_name: regFullName.trim(),
      preferred_language: regLanguage,
      district: regDistrict.trim() || null,
    });
    setBusy(false);

    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }

    setLanguage(regLanguage);
    markIncompleteRegistration(false);
    await refreshAccountRole();
    navigate('/dashboard/citizen');
  };

  const handleSendRecoveryOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isValidEmail(recEmail)) {
      setError(t.auth.validation.invalidEmail);
      return;
    }

    const client = getSupabaseClient();
    if (!client) {
      setError(t.auth.livePausedAuthNotice);
      return;
    }

    setBusy(true);
    const { error: recErr } = await client.auth.resetPasswordForEmail(recEmail.trim(), {
      redirectTo: `${window.location.origin}/auth/citizen`,
    });
    setBusy(false);

    if (recErr) {
      setError(mapAuthError(recErr, t));
      return;
    }

    setRecStep(2);
    setNotice(t.auth.verifyRecoveryOtpButton);
  };

  const handleVerifyRecoveryOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!recOtp.trim()) {
      setError(t.auth.validation.otpRequired);
      return;
    }

    const client = getSupabaseClient();
    if (!client) {
      setError(t.auth.livePausedAuthNotice);
      return;
    }

    setBusy(true);
    const { error: verifyErr } = await client.auth.verifyOtp({
      email: recEmail.trim(),
      token: recOtp.trim(),
      type: 'recovery',
    });
    setBusy(false);

    if (verifyErr) {
      setError(mapAuthError(verifyErr, t));
      return;
    }

    markRecoverySession(true);
    setRecStep(3);
  };

  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const minimumLength = accountKind === 'admin_password_setup' ? 12 : 8;
    if (recPassword.length < minimumLength) {
      setError(accountKind === 'admin_password_setup' ? t.auth.adminPasswordMin : t.auth.validation.passwordMin);
      return;
    }
    if (recPassword !== recConfirmPassword) {
      setError(t.auth.validation.passwordMismatch);
      return;
    }

    const client = getSupabaseClient();
    if (!client) {
      setError(t.auth.livePausedAuthNotice);
      return;
    }

    setBusy(true);
    if (accountKind === 'admin_password_setup') {
      if (!setupCurrentPassword) {
        setBusy(false);
        setError(t.common.requiredField);
        return;
      }
      const { data, error: setupError } = await client.functions.invoke('complete-admin-password-setup', {
        body: { currentPassword: setupCurrentPassword, password: recPassword },
      });
      if (setupError || data?.success !== true) {
        setBusy(false);
        setError(typeof data?.error === 'string' ? data.error : t.common.requestFailedError);
        return;
      }

      // The trusted Edge Function clears app_metadata and activates the allowlisted
      // administrator atomically. Sign out so the next login receives a fresh JWT.
      await signOut();
      setBusy(false);
      setRecStep(1);
      setRecPassword('');
      setRecConfirmPassword('');
      setSetupCurrentPassword('');
      setMode('login');
      setNotice(t.auth.adminPasswordSetupSuccess);
      return;
    }

    const { error: updateErr } = await client.auth.updateUser({ password: recPassword });
    if (updateErr) {
      setBusy(false);
      setError(mapAuthError(updateErr, t));
      return;
    }

    // Recovery sessions must terminate and return the user to normal sign-in
    await signOut();
    setBusy(false);
    setRecStep(1);
    setRecPassword('');
    setRecConfirmPassword('');
    setMode('login');
    setNotice(t.common.successSaved);
  };

  const entryPointList: PortalEntryPoint[] = ['citizen', 'provider', 'admin'];

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:py-14 space-y-6">
      <div className="space-y-2">
        <div>
          <BrandLogo size="sm" alt={t.meta.brandName} />
        </div>
        <h1 className="font-serif text-3xl font-semibold text-ink">{t.auth.title}</h1>
        <p className="text-sm leading-relaxed text-ink-muted">{t.auth.subtitle}</p>
      </div>

      {!SUPABASE_CONFIG.isLiveEnabled && (
        <BackendNotice title={t.common.unavailableFeature} body={t.auth.livePausedAuthNotice} />
      )}

      {/* Three Explicit Sign-In Entry Points */}
      <section aria-label={t.auth.entryPointsTitle} className="space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          {t.auth.entryPointsTitle}
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {entryPointList.map((entry) => {
            const active = portalEntry === entry;
            return (
              <button
                key={entry}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setPortalEntry(entry);
                  setError(null);
                  setNotice(null);
                  if (entry !== 'citizen' && mode === 'register') {
                    setMode('login');
                  }
                }}
                className={`rounded-lg border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-brand bg-brand-pale/60 dark:bg-card'
                    : 'border-border bg-card hover:border-brand/50'
                }`}
              >
                <p className={`text-sm font-semibold ${active ? 'text-brand' : 'text-ink'}`}>
                  {t.auth.entryPoints[entry].label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {t.auth.entryPoints[entry].description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Unassigned Google login completion card (only when all role checks succeeded with empty) */}
      {user && accountKind === 'unassigned' && !isRecoverySession && !isIncompleteRegistration && (
        <div className="rounded-lg border border-border bg-card p-6 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-ink">{t.auth.completeRegistrationButton}</h2>
          <p className="text-sm text-ink-muted">{t.auth.googleSecurityNote}</p>
          <form onSubmit={handleCompleteGoogleCitizenProfile} className="space-y-4">
            <div>
              <label htmlFor="google-fullname" className="block text-xs font-medium text-ink mb-1">
                {t.auth.fullNameLabel}
              </label>
              <input
                id="google-fullname"
                type="text"
                required
                value={regFullName}
                onChange={(e) => setRegFullName(e.target.value)}
                className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="google-lang" className="block text-xs font-medium text-ink mb-1">
                  {t.auth.preferredLanguageLabel}
                </label>
                <select
                  id="google-lang"
                  value={regLanguage}
                  onChange={(e) => setRegLanguage(e.target.value as LanguageCode)}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                >
                  <option value="en">English</option>
                  <option value="rw">Kinyarwanda</option>
                  <option value="fr">Français</option>
                </select>
              </div>
              <div>
                <label htmlFor="google-district" className="block text-xs font-medium text-ink mb-1">
                  {t.auth.districtLabel}
                </label>
                <input
                  id="google-district"
                  type="text"
                  value={regDistrict}
                  onChange={(e) => setRegDistrict(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={busy}
                className="h-10 rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
              >
                {t.auth.completeRegistrationButton}
              </button>
              <button
                type="button"
                onClick={() => signOut()}
                className="h-10 rounded-md border border-border bg-surface px-4 text-sm font-medium text-ink"
              >
                {t.nav.signOut}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Mode Tabs */}
      <div role="tablist" aria-label={t.auth.title} className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-card p-1">
        {(['login', 'register', 'recovery'] as AuthMode[]).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={mode === tab}
            onClick={() => {
              setMode(tab);
              setError(null);
              setNotice(null);
            }}
            className={`h-9 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap truncate ${
              mode === tab ? 'bg-brand text-white' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {tab === 'login' ? t.auth.tabLogin : tab === 'register' ? t.auth.tabRegister : t.auth.tabRecovery}
          </button>
        ))}
      </div>

      {error && <ErrorBanner message={error} />}
      {notice && (
        <div className="rounded-lg border border-border bg-brand-pale px-4 py-3 text-sm text-ink">
          {notice}
        </div>
      )}

      {/* LOGIN FORM (Unified Supabase Auth for Citizens, Support Providers, and Administrators) */}
      {mode === 'login' && (
        <div className="rounded-lg border border-border bg-card p-6 space-y-5">
          <div className="border-b border-border pb-3">
            <h2 className="font-serif text-lg font-semibold text-ink">
              {t.auth.entryPoints[portalEntry].label}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {t.auth.entryPoints[portalEntry].description}
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-ink mb-1.5">
                {t.auth.emailLabel}
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="login-password" className="text-xs font-medium text-ink">
                  {t.auth.passwordLabel}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode('recovery');
                    setError(null);
                  }}
                  className="text-xs font-medium text-brand hover:underline"
                >
                  {t.auth.forgotPasswordLink}
                </button>
              </div>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="h-10 w-full rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
            >
              {t.auth.signInButton}
            </button>
          </form>

          {portalEntry === 'citizen' && (
            <div className="border-t border-border pt-4 space-y-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleLogin}
                className="h-10 w-full rounded-md border border-border bg-surface px-5 text-sm font-medium text-ink hover:border-brand disabled:opacity-60"
              >
                {t.auth.googleButton}
              </button>
              <p className="text-xs leading-relaxed text-ink-muted">{t.auth.googleSecurityNote}</p>
            </div>
          )}
        </div>
      )}

      {/* CITIZEN REGISTRATION (Unsafe signInWithOtp path blocked until server-side pre-OTP check exists) */}
      {mode === 'register' && (
        <div className="space-y-4">
          <BackendNotice
            title={t.auth.registrationBlockedTitle}
            body={t.auth.registrationBlockedBody}
          />

          <div className="rounded-lg border border-border bg-card p-6 space-y-4 opacity-75">
            <div className="flex flex-wrap items-center gap-3 border-b border-border pb-3 text-xs font-medium text-ink-muted">
              <span>{t.auth.stepLabels.step1}</span>
              <span aria-hidden="true">·</span>
              <span>{t.auth.stepLabels.step2}</span>
              <span aria-hidden="true">·</span>
              <span>{t.auth.stepLabels.step3}</span>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="reg-email-disabled" className="block text-xs font-medium text-ink mb-1.5">
                  {t.auth.emailLabel}
                </label>
                <input
                  id="reg-email-disabled"
                  type="email"
                  disabled
                  placeholder={t.auth.emailLabel}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink-muted cursor-not-allowed"
                />
              </div>
              <button
                type="button"
                disabled
                className="h-10 w-full rounded-md border border-border bg-surface px-5 text-sm font-semibold text-ink-muted cursor-not-allowed"
              >
                {t.auth.sendOtpButton}
              </button>
            </div>

            <div className="border-t border-border pt-4 space-y-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleLogin}
                className="h-10 w-full rounded-md border border-border bg-surface px-5 text-sm font-medium text-ink hover:border-brand disabled:opacity-60"
              >
                {t.auth.googleButton}
              </button>
              <p className="text-xs leading-relaxed text-ink-muted">{t.auth.googleSecurityNote}</p>
            </div>
          </div>
        </div>
      )}

      {/* PASSWORD RECOVERY */}
      {mode === 'recovery' && (
        <div className="rounded-lg border border-border bg-card p-6 space-y-5">
          {accountKind === 'admin_password_setup' ? (
            <p className="text-xs leading-relaxed text-ink-muted">{t.auth.adminPasswordSetupNotice}</p>
          ) : isRecoverySession ? (
            <p className="text-xs leading-relaxed text-ink-muted">{t.auth.recoverySessionWarning}</p>
          ) : null}

          {recStep === 1 && (
            <form onSubmit={handleSendRecoveryOtp} className="space-y-4">
              <div>
                <label htmlFor="rec-email" className="block text-xs font-medium text-ink mb-1.5">
                  {t.auth.emailLabel}
                </label>
                <input
                  id="rec-email"
                  type="email"
                  required
                  value={recEmail}
                  onChange={(e) => setRecEmail(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-10 w-full rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
              >
                {t.auth.sendRecoveryOtpButton}
              </button>
            </form>
          )}

          {recStep === 2 && (
            <form onSubmit={handleVerifyRecoveryOtp} className="space-y-4">
              <div>
                <label htmlFor="rec-otp" className="block text-xs font-medium text-ink mb-1.5">
                  {t.auth.otpLabel}
                </label>
                <input
                  id="rec-otp"
                  type="text"
                  inputMode="numeric"
                  required
                  value={recOtp}
                  onChange={(e) => setRecOtp(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 font-mono text-sm text-ink"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-10 w-full rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
              >
                {t.auth.verifyRecoveryOtpButton}
              </button>
            </form>
          )}

          {recStep === 3 && (
            <form onSubmit={handleSaveNewPassword} className="space-y-4">
              {accountKind === 'admin_password_setup' && (
                <div>
                  <label htmlFor="admin-current-pw" className="block text-xs font-medium text-ink mb-1.5">
                    {t.auth.currentPasswordLabel}
                  </label>
                  <input
                    id="admin-current-pw"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={setupCurrentPassword}
                    onChange={(e) => setSetupCurrentPassword(e.target.value)}
                    className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                  />
                </div>
              )}
              <div>
                <label htmlFor="rec-new-pw" className="block text-xs font-medium text-ink mb-1.5">
                  {t.auth.passwordLabel}
                </label>
                <input
                  id="rec-new-pw"
                  type="password"
                  required
                  minLength={accountKind === 'admin_password_setup' ? 12 : 8}
                  value={recPassword}
                  onChange={(e) => setRecPassword(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="rec-confirm-pw" className="block text-xs font-medium text-ink mb-1.5">
                  {t.auth.confirmPasswordLabel}
                </label>
                <input
                  id="rec-confirm-pw"
                  type="password"
                  required
                  minLength={8}
                  value={recConfirmPassword}
                  onChange={(e) => setRecConfirmPassword(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-10 w-full rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
              >
                {t.auth.updatePasswordButton}
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={() => {
              setMode('login');
              setRecStep(1);
            }}
            className="text-xs font-medium text-brand hover:underline"
          >
            {t.auth.returnToLogin}
          </button>
        </div>
      )}
    </div>
  );
}
