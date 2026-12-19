import React, { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { BackendNotice } from '../components/BackendNotice';
import { BrandLogo } from '../components/BrandMark';
import { ErrorBanner } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getSupabaseClient, SUPABASE_CONFIG } from '../lib/supabaseClient';
import { useRouter } from '../routes/RouterContext';
import { mapAuthError } from '../translations';
import type { LanguageCode } from '../types/database';

type AuthMode = 'login' | 'register' | 'recovery';
type PortalEntryPoint = 'citizen' | 'provider' | 'admin';

export function AuthPage({ initialPortal = 'citizen' }: { initialPortal?: PortalEntryPoint }) {
  const { t, language, setLanguage } = useLanguage();
  const { navigate } = useRouter();
  const {
    user,
    accountKind,
    authError,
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
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regFullName, setRegFullName] = useState('');
  const [regLanguage, setRegLanguage] = useState<LanguageCode>(language);
  const [regDistrict, setRegDistrict] = useState('');

  // Password Recovery fields
  const [recStep, setRecStep] = useState<1 | 2 | 3 | 4>(1);
  const [recEmail, setRecEmail] = useState('');
  const [recOtp, setRecOtp] = useState('');
  const [recPassword, setRecPassword] = useState('');
  const [recConfirmPassword, setRecConfirmPassword] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [showRecoveryPassword, setShowRecoveryPassword] = useState(false);
  const [showRecoveryConfirm, setShowRecoveryConfirm] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegistrationPassword, setShowRegistrationPassword] = useState(false);
  const [showRegistrationConfirm, setShowRegistrationConfirm] = useState(false);

  useEffect(() => {
    setPortalEntry(initialPortal);
  }, [initialPortal]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  useEffect(() => {
    if (isRecoverySession) {
      setMode('recovery');
      setRecStep(3);
    } else if (user && !isRecoverySession && !isIncompleteRegistration) {
      if (accountKind === 'admin') navigate('/admin');
      else if (accountKind === 'provider_invitation_pending') navigate('/provider/invitations');
      else if (['provider_applicant', 'provider_application_rejected', 'provider_application_approved', 'provider_suspended'].includes(accountKind)) navigate('/apply/provider');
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

    try {
      window.sessionStorage.setItem('pc_google_citizen_intent', 'true');
    } catch {
      setError(t.auth.roleCheckFailedError);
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
      try { window.sessionStorage.removeItem('pc_google_citizen_intent'); } catch { /* ignore storage errors */ }
      setError(mapAuthError(oauthErr, t));
    }
  };

  const handleSendRecoveryOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (portalEntry === 'admin') {
      setError(t.auth.adminRecoverySeparate);
      setMode('login');
      return;
    }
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
      const message = (recErr.message ?? '').toLowerCase();
      const isUnknownAccount = message.includes('user not found') || message.includes('email not found');
      const isRateLimited = recErr.code === 'over_email_send_rate_limit' || recErr.code === 'over_request_rate_limit' || message.includes('rate limit');
      if (!isUnknownAccount && isRateLimited) {
        setError(t.auth.errors.rateLimit);
        return;
      }
      if (!isUnknownAccount) {
        setError(mapAuthError(recErr, t));
        return;
      }
    }

    setRecStep(2);
    setRecOtp('');
    setResendSeconds(60);
    // Keep the response generic so the interface does not reveal whether an email is registered.
    setNotice(t.auth.recoveryEmailSent);
  };


  const handleResendRecoveryOtp = async () => {
    if (resendSeconds > 0 || busy) return;
    const client = getSupabaseClient();
    if (!client) {
      setError(t.auth.livePausedAuthNotice);
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(true);
    const { error: resendError } = await client.auth.resetPasswordForEmail(recEmail.trim(), {
      redirectTo: `${window.location.origin}/auth/citizen`,
    });
    setBusy(false);
    if (resendError) {
      setError(mapAuthError(resendError, t));
      return;
    }
    setRecOtp('');
    setResendSeconds(60);
    setNotice(t.auth.recoveryEmailSent);
  };

  const handleVerifyRecoveryOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (portalEntry === 'admin') {
      setError(t.auth.adminRecoverySeparate);
      setMode('login');
      return;
    }
    setError(null);

    if (!/^\d{6}$/.test(recOtp)) {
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
      token: recOtp,
      type: 'recovery',
    });
    setBusy(false);

    if (verifyErr) {
      setError(mapAuthError(verifyErr, t));
      return;
    }

    markRecoverySession(true);
    setRecStep(3);
    setNotice(null);
  };

  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (portalEntry === 'admin') {
      setError(t.auth.adminRecoverySeparate);
      setMode('login');
      return;
    }
    setError(null);

    if (!isRecoverySession) {
      setError(t.auth.errors.recoveryVerificationRequired);
      setRecStep(2);
      return;
    }
    if (recPassword.length < 8) {
      setError(t.auth.validation.passwordMin);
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
    const { data: recoverySessionData } = await client.auth.getSession();
    if (!recoverySessionData.session || !isRecoverySession) {
      setBusy(false);
      setError(t.auth.errors.recoveryVerificationRequired);
      setRecStep(2);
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
    setRecStep(4);
    setRecPassword('');
    setRecConfirmPassword('');
    setMode('recovery');
    setNotice(t.auth.passwordResetSuccess);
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
                  if (entry === 'admin' && mode === 'register') {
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

      {/* Mode Tabs */}
      <div role="tablist" aria-label={t.auth.title} className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-card p-1">
        {(['login', ...(portalEntry !== 'admin' ? ['register'] : []), 'recovery'] as AuthMode[]).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={mode === tab}
            onClick={() => {
              setMode(tab);
              if (tab === 'recovery') setRecStep(1);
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
      {!error && authError && <ErrorBanner message={t.auth.roleCheckFailedError} />}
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
                {portalEntry !== 'admin' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('recovery');
                    setRecStep(1);
                    setError(null);
                  }}
                  className="text-xs font-medium text-brand hover:underline"
                >
                  {t.auth.forgotPasswordLink}
                </button>
                )}
              </div>
              <div className="relative">
              <input
                id="login-password"
                type={showLoginPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="h-10 w-full rounded-md border border-border bg-surface px-3 pr-10 text-sm text-ink"
              />
              <button type="button" onClick={() => setShowLoginPassword((v) => !v)} aria-label={showLoginPassword ? t.auth.hidePassword : t.auth.showPassword} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted">
                {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
              </div>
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

      {/* Citizen email-and-password registration */}
      {mode === 'register' && (portalEntry === 'citizen' || portalEntry === 'provider') && (
        <div className="rounded-lg border border-border bg-card p-6 space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError(null);
              setNotice(null);
              if (!regFullName.trim()) {
                setError(t.auth.validation.fullNameRequired);
                return;
              }
              if (!isValidEmail(regEmail)) {
                setError(t.auth.validation.invalidEmail);
                return;
              }
              if (regPassword.length < 8) {
                setError(t.auth.validation.passwordMin);
                return;
              }
              if (regPassword !== regConfirmPassword) {
                setError(t.auth.validation.passwordMismatch);
                return;
              }
              const client = getSupabaseClient();
              if (!client) {
                setError(t.auth.livePausedAuthNotice);
                return;
              }
              setBusy(true);
              const { data, error: signUpError } = await client.auth.signUp({
                email: regEmail.trim(),
                password: regPassword,
                options: {
                  emailRedirectTo: `${window.location.origin}/auth/${portalEntry}`,
                  data: {
                    account_type: portalEntry === 'provider' ? 'provider_applicant' : 'citizen',
                    full_name: regFullName.trim(),
                    preferred_language: regLanguage,
                    ...(portalEntry === 'citizen' ? { district: regDistrict.trim() || null } : {}),
                  },
                },
              });
              setBusy(false);
              if (signUpError) {
                setError(mapAuthError(signUpError, t));
                return;
              }
              if (data.session) {
                markIncompleteRegistration(false);
                setNotice(t.auth.registrationCreatedNotice);
                if (portalEntry === 'provider') navigate('/apply/provider');
              } else {
                setNotice(t.auth.registrationEmailSent);
              }
            }}
            className="space-y-4"
          >
            <div>
              <label htmlFor="reg-fullname" className="block text-xs font-medium text-ink mb-1.5">
                {t.auth.fullNameLabel}
              </label>
              <input
                id="reg-fullname"
                type="text"
                autoComplete="name"
                required
                value={regFullName}
                onChange={(e) => setRegFullName(e.target.value)}
                className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium text-ink mb-1.5">
                {t.auth.emailLabel}
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium text-ink mb-1.5">
                  {t.auth.passwordLabel}
                </label>
                <div className="relative">
                <input
                  id="reg-password"
                  type={showRegistrationPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 pr-10 text-sm text-ink"
                />
                <button type="button" onClick={() => setShowRegistrationPassword((v) => !v)} aria-label={showRegistrationPassword ? t.auth.hidePassword : t.auth.showPassword} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted">
                  {showRegistrationPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                </div>
              </div>
              <div>
                <label htmlFor="reg-confirm-password" className="block text-xs font-medium text-ink mb-1.5">
                  {t.auth.confirmPasswordLabel}
                </label>
                <div className="relative">
                <input
                  id="reg-confirm-password"
                  type={showRegistrationConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 pr-10 text-sm text-ink"
                />
                <button type="button" onClick={() => setShowRegistrationConfirm((v) => !v)} aria-label={showRegistrationConfirm ? t.auth.hidePassword : t.auth.showPassword} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted">
                  {showRegistrationConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                </div>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-language" className="block text-xs font-medium text-ink mb-1.5">
                  {t.auth.preferredLanguageLabel}
                </label>
                <select
                  id="reg-language"
                  value={regLanguage}
                  onChange={(e) => setRegLanguage(e.target.value as LanguageCode)}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                >
                  <option value="rw">Kinyarwanda</option>
                  <option value="en">English</option>
                  <option value="fr">Français</option>
                </select>
              </div>
              {portalEntry === 'citizen' && <div>
                <label htmlFor="reg-district" className="block text-xs font-medium text-ink mb-1.5">
                  {t.auth.districtLabel}
                </label>
                <input
                  id="reg-district"
                  type="text"
                  value={regDistrict}
                  onChange={(e) => setRegDistrict(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                />
              </div>}
            </div>
            <button
              type="submit"
              disabled={busy}
              className="h-10 w-full rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
            >
              {busy ? t.common.loading : t.auth.tabRegister}
            </button>
          </form>
        </div>
      )}

      {/* PASSWORD RECOVERY */}
      {mode === 'recovery' && (
        <div className="rounded-lg border border-border bg-card p-6 space-y-5">
          {isRecoverySession && (
            <p className="text-xs leading-relaxed text-ink-muted">{t.auth.recoverySessionWarning}</p>
          )}

          {recStep === 1 && (
            <form onSubmit={handleSendRecoveryOtp} className="space-y-4">
              <div>
                <label htmlFor="rec-email" className="block text-xs font-medium text-ink mb-1.5">
                  {t.auth.emailLabel}
                </label>
                <input
                  id="rec-email"
                  type="email"
                  autoComplete="email"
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
                {busy ? t.common.loading : t.auth.sendRecoveryOtpButton}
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
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={recOtp}
                  onChange={(e) => setRecOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 font-mono text-sm tracking-[0.35em] text-ink"
                />
              </div>
              <button
                type="submit"
                disabled={busy || recOtp.length !== 6}
                className="h-10 w-full rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
              >
                {busy ? t.common.loading : t.auth.verifyRecoveryOtpButton}
              </button>
              <div className="flex items-center justify-between gap-3 text-xs text-ink-muted">
                <span>{resendSeconds > 0 ? t.auth.resendWait.replace('{seconds}', String(resendSeconds)) : t.auth.resendReady}</span>
                <button
                  type="button"
                  disabled={busy || resendSeconds > 0}
                  onClick={handleResendRecoveryOtp}
                  className="font-semibold text-brand hover:underline disabled:opacity-50"
                >
                  {t.auth.resendRecoveryOtp}
                </button>
              </div>
            </form>
          )}

          {recStep === 3 && (
            <form onSubmit={handleSaveNewPassword} className="space-y-4">
              <div>
                <label htmlFor="rec-new-pw" className="block text-xs font-medium text-ink mb-1.5">
                  {t.auth.passwordLabel}
                </label>
                <div className="relative">
                  <input
                    id="rec-new-pw"
                    type={showRecoveryPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={portalEntry === 'admin' ? 12 : 8}
                    value={recPassword}
                    onChange={(e) => setRecPassword(e.target.value)}
                    className="h-10 w-full rounded-md border border-border bg-surface px-3 pr-10 text-sm text-ink"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRecoveryPassword((value) => !value)}
                    aria-label={showRecoveryPassword ? t.auth.hidePassword : t.auth.showPassword}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted"
                  >
                    {showRecoveryPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="rec-confirm-pw" className="block text-xs font-medium text-ink mb-1.5">
                  {t.auth.confirmPasswordLabel}
                </label>
                <div className="relative">
                  <input
                    id="rec-confirm-pw"
                    type={showRecoveryConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={recConfirmPassword}
                    onChange={(e) => setRecConfirmPassword(e.target.value)}
                    className="h-10 w-full rounded-md border border-border bg-surface px-3 pr-10 text-sm text-ink"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRecoveryConfirm((value) => !value)}
                    aria-label={showRecoveryConfirm ? t.auth.hidePassword : t.auth.showPassword}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted"
                  >
                    {showRecoveryConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <p className="text-xs text-ink-muted">{t.auth.passwordRequirements}</p>
              <button
                type="submit"
                disabled={busy || !recPassword || !recConfirmPassword}
                className="h-10 w-full rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
              >
                {busy ? t.common.loading : t.auth.updatePasswordButton}
              </button>
            </form>
          )}

          {recStep === 4 && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setRecStep(1);
                setNotice(null);
                setLoginEmail(recEmail);
              }}
              className="h-10 w-full rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              {t.auth.returnToLogin}
            </button>
          )}
          {recStep !== 4 && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setRecStep(1);
                setNotice(null);
              }}
              className="text-xs font-medium text-brand hover:underline"
            >
              {t.auth.returnToLogin}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
