import React, { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { BackendNotice } from '../components/BackendNotice';
import { BrandLogo } from '../components/BrandMark';
import { ErrorBanner } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { completePasswordReset, getBackendClient, NEON_CONFIG } from '../lib/backendClient';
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
  const [registrationAwaitingOtp, setRegistrationAwaitingOtp] = useState(false);
  const [registrationOtp, setRegistrationOtp] = useState('');
  const [adminAwaitingOtp, setAdminAwaitingOtp] = useState(false);

  // Password Recovery fields
  const [recStep, setRecStep] = useState<1 | 3 | 4>(1);
  const [recEmail, setRecEmail] = useState('');
  const [recPassword, setRecPassword] = useState('');
  const [recConfirmPassword, setRecConfirmPassword] = useState('');
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [showRecoveryPassword, setShowRecoveryPassword] = useState(false);
  const [showRecoveryConfirm, setShowRecoveryConfirm] = useState(false);

  useEffect(() => {
    setPortalEntry(initialPortal);
    const params = new URLSearchParams(window.location.search);
    const requestedPortal = params.get('portal');
    if (requestedPortal === 'citizen' || requestedPortal === 'provider' || requestedPortal === 'admin') setPortalEntry(requestedPortal);
    const requestedMode = params.get('mode');
    if (requestedMode === 'recovery') setMode('recovery');
    else if (requestedMode === 'register' && requestedPortal !== 'admin' && initialPortal !== 'admin') setMode('register');
    else if (requestedPortal === 'admin' || initialPortal === 'admin') setMode('login');
  }, [initialPortal]);

  // Neon Auth (Better Auth) reset links redirect here with `?token=` on
  // success or `?error=INVALID_TOKEN` when the link is invalid or expired.
  // The token is kept in memory only and removed from the address bar.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const callbackError = params.get('error');
    if (!token && !callbackError) return;
    params.delete('token');
    params.delete('error');
    const remaining = params.toString();
    window.history.replaceState({}, document.title, `${window.location.pathname}${remaining ? `?${remaining}` : ''}`);
    markRecoverySession(false);
    setMode('recovery');
    if (token) {
      setResetToken(token);
      setRecStep(3);
      return;
    }
    setResetToken(null);
    setRecStep(1);
    setError(mapAuthError({ message: callbackError ?? 'INVALID_TOKEN', code: callbackError ?? undefined }, t));
  }, [markRecoverySession, t]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  useEffect(() => {
    if (isRecoverySession) {
      setMode('recovery');
      setRecStep(3);
      return;
    }
    if (!user || isIncompleteRegistration || accountKind === 'anonymous' || accountKind === 'unassigned') return;

    // The selected card determines the intended portal. Backend-resolved roles
    // still decide whether access is allowed; a portal choice never grants a role.
    if (portalEntry === 'admin') {
      if (accountKind === 'admin') navigate('/admin');
      else setError(t.adminPortal.failClosedBody);
      return;
    }

    if (portalEntry === 'provider') {
      if (accountKind === 'provider') navigate('/portal/provider');
      else if (accountKind === 'provider_invitation_pending') navigate('/provider/invitations');
      else if (['provider_applicant', 'provider_application_rejected', 'provider_application_approved', 'provider_suspended'].includes(accountKind)) navigate('/apply/provider');
      else setError(t.providerPortal.accessDeniedBody);
      return;
    }

    if (accountKind === 'citizen') navigate('/dashboard/citizen');
    else setError(t.auth.roleConflictCitizenGuard);
  }, [accountKind, isIncompleteRegistration, isRecoverySession, navigate, portalEntry, t, user]);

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

    const client = getBackendClient();
    if (!client) {
      setError(t.auth.livePausedAuthNotice);
      return;
    }

    setBusy(true);
    const { error: signInErr } = await client.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword,
    });
    if (signInErr) {
      // Neon Auth rejects sign-in until the email is verified. For self-service
      // portals, send a fresh code and reuse the existing verification screen.
      if (signInErr.code === 'email_not_confirmed') {
        const { error: resendError } = await client.auth.resend({
          type: 'signup',
          email: loginEmail.trim(),
          options: { emailRedirectTo: `${window.location.origin}/auth/${portalEntry}` },
        });
        setBusy(false);
        setRegEmail(loginEmail.trim());
        setRegistrationOtp('');
        if (portalEntry === 'admin') {
          // Existing allowlisted administrators never register. They only verify
          // ownership of their existing email before normal sign-in can continue.
          setAdminAwaitingOtp(true);
          setMode('login');
        } else if (portalEntry === 'citizen' || portalEntry === 'provider') {
          setRegistrationAwaitingOtp(true);
          setMode('register');
        } else {
          setError(mapAuthError(signInErr, t));
          return;
        }
        if (resendError) setError(mapAuthError(resendError, t));
        else setNotice(t.auth.errors.emailNotConfirmed);
        return;
      }
      setBusy(false);
      setError(mapAuthError(signInErr, t));
      return;
    }
    setBusy(false);

    markRecoverySession(false);
    markIncompleteRegistration(false);
    await refreshAccountRole();
  };

  const handleSendRecoveryLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!isValidEmail(recEmail)) { setError(t.auth.validation.invalidEmail); return; }
    const client = getBackendClient();
    if (!client) { setError(t.auth.livePausedAuthNotice); return; }
    setBusy(true);
    const redirectTo = new URL('/auth/reset-password', window.location.origin);
    redirectTo.searchParams.set('portal', portalEntry);
    // The app uses Neon's Supabase-compatible auth adapter. Its supported
    // password-reset entry point is resetPasswordForEmail(email, options);
    // requestPasswordReset belongs to the raw Better Auth client and is not
    // exposed on this adapter.
    if (typeof client.auth.resetPasswordForEmail !== 'function') {
      setBusy(false);
      setError('Password recovery is temporarily unavailable. Please try again later.');
      return;
    }
    let recoveryError: unknown = null;
    try {
      const result = await client.auth.resetPasswordForEmail(
        recEmail.trim(),
        { redirectTo: redirectTo.toString() },
      );
      recoveryError = result?.error ?? null;
    } catch (requestError) {
      recoveryError = requestError;
    }
    setBusy(false);
    if (recoveryError) { setError(mapAuthError(recoveryError, t)); return; }
    // Neon Auth returns the same response for unknown addresses to prevent account enumeration.
    setResendSeconds(60);
    setNotice(t.auth.recoveryEmailSent);
  };

  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!resetToken) {
      setError(t.auth.errors.recoveryVerificationRequired);
      setRecStep(1);
      return;
    }
    const minimumPasswordLength = portalEntry === 'admin' ? 12 : 8;
    if (recPassword.length < minimumPasswordLength) {
      setError(t.auth.validation.passwordMin);
      return;
    }
    if (recPassword !== recConfirmPassword) {
      setError(t.auth.validation.passwordMismatch);
      return;
    }

    if (!getBackendClient()) {
      setError(t.auth.livePausedAuthNotice);
      return;
    }

    setBusy(true);
    const { error: resetErr } = await completePasswordReset(resetToken, recPassword);
    if (resetErr) {
      setBusy(false);
      setError(mapAuthError(resetErr, t));
      if (/token/i.test(`${resetErr.code ?? ''} ${resetErr.message}`)) {
        setResetToken(null);
        setRecStep(1);
      }
      return;
    }

    // The reset token is single-use. End any existing session so the user
    // signs in again through the portal they intended to use.
    setResetToken(null);
    if (user) await signOut();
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

      {!NEON_CONFIG.isLiveEnabled && (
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
                  navigate(`/auth/${entry}`);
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
        {(['login', ...(['citizen', 'provider'].includes(portalEntry) ? ['register'] : []), 'recovery'] as AuthMode[]).map((tab) => (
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
                <button
                  type="button"
                  onClick={() => {
                    setRecEmail(loginEmail.trim());
                    setMode('recovery');
                    setRecStep(1);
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

        </div>
      )}

      {/* Existing administrators verify their existing email; this is not registration. */}
      {portalEntry === 'admin' && adminAwaitingOtp && (
        <div className="rounded-lg border border-border bg-card p-6 space-y-4">
          <form onSubmit={async (e) => {
            e.preventDefault(); setError(null); setNotice(null);
            if (!/^\d{6}$/.test(registrationOtp.trim())) { setError('Enter the 6-digit code from your email.'); return; }
            const client = getBackendClient(); if (!client) { setError(t.auth.livePausedAuthNotice); return; }
            setBusy(true);
            const { error: verifyError } = await client.auth.verifyOtp({ email: regEmail.trim(), token: registrationOtp.trim(), type: 'signup' });
            setBusy(false);
            if (verifyError) { setError(mapAuthError(verifyError, t)); return; }
            setAdminAwaitingOtp(false); setRegistrationOtp('');
            setNotice('Email verified. Sign in with your new password to finish administrator setup.');
          }} className="space-y-4">
            <p className="text-sm text-ink-muted">This existing administrator account needs email verification. Enter the 6-digit code sent to <strong>{regEmail}</strong>. This does not create a new account.</p>
            <input aria-label="Administrator email verification code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={registrationOtp} onChange={(e) => setRegistrationOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} className="h-12 w-full rounded-md border border-border bg-surface px-3 text-center text-xl tracking-[0.35em] text-ink" />
            <button type="submit" disabled={busy || registrationOtp.length !== 6} className="h-10 w-full rounded-md bg-brand px-5 text-sm font-semibold text-white disabled:opacity-60">{busy ? t.common.loading : 'Verify existing account'}</button>
            <button type="button" disabled={busy} onClick={async () => { const client = getBackendClient(); if (!client) return; setBusy(true); const { error: resendError } = await client.auth.resend({ type: 'signup', email: regEmail.trim(), options: { emailRedirectTo: `${window.location.origin}/auth/admin` } }); setBusy(false); if (resendError) setError(mapAuthError(resendError, t)); else setNotice('A new verification code has been sent.'); }} className="text-xs font-semibold text-brand underline">Resend code</button>
          </form>
        </div>
      )}

      {/* Citizen email-and-password registration */}
      {mode === 'register' && (portalEntry === 'citizen' || portalEntry === 'provider') && (
        <div className="rounded-lg border border-border bg-card p-6 space-y-4">
          {registrationAwaitingOtp ? (
            <form onSubmit={async (e) => {
              e.preventDefault(); setError(null); setNotice(null);
              if (!/^\d{6}$/.test(registrationOtp.trim())) { setError('Enter the 6-digit code from your email.'); return; }
              const client = getBackendClient(); if (!client) { setError(t.auth.livePausedAuthNotice); return; }
              setBusy(true);
              const { error: verifyError } = await client.auth.verifyOtp({ email: regEmail.trim(), token: registrationOtp.trim(), type: 'signup' });
              setBusy(false);
              if (verifyError) { setError(mapAuthError(verifyError, t)); return; }
              setRegistrationAwaitingOtp(false); setRegistrationOtp('');
              await refreshAccountRole();
              if (portalEntry === 'provider') navigate('/apply/provider');
              else setNotice(t.auth.registrationCreatedNotice);
            }} className="space-y-4">
              <p className="text-sm text-ink-muted">Enter the 6-digit verification code sent to <strong>{regEmail}</strong>.</p>
              <input aria-label="Email verification code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={registrationOtp} onChange={(e) => setRegistrationOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} className="h-12 w-full rounded-md border border-border bg-surface px-3 text-center text-xl tracking-[0.35em] text-ink" />
              <button type="submit" disabled={busy || registrationOtp.length !== 6} className="h-10 w-full rounded-md bg-brand px-5 text-sm font-semibold text-white disabled:opacity-60">{busy ? t.common.loading : 'Verify email'}</button>
              <button type="button" disabled={busy} onClick={async () => { const client = getBackendClient(); if (!client) return; setBusy(true); const { error: resendError } = await client.auth.resend({ type: 'signup', email: regEmail.trim(), options: { emailRedirectTo: `${window.location.origin}/auth/${portalEntry}` } }); setBusy(false); if (resendError) setError(mapAuthError(resendError, t)); else setNotice('A new verification code has been sent.'); }} className="text-xs font-semibold text-brand underline">Resend code</button>
            </form>
          ) : <form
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
              const client = getBackendClient();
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
                    district: regDistrict.trim() || null,
                  },
                },
              });
              setBusy(false);
              if (signUpError && !/failed to retrieve user session|session not found|session_not_found/i.test(`${signUpError.message ?? ''} ${signUpError.code ?? ''}`)) {
                setError(mapAuthError(signUpError, t));
                return;
              }
              if (data.session) {
                markIncompleteRegistration(false);
                setNotice(t.auth.registrationCreatedNotice);
              } else {
                setRegistrationAwaitingOtp(true);
                setRegistrationOtp('');
                setNotice('We sent a one-time verification code to your email. Enter it below to activate your account.');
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
                <input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="reg-confirm-password" className="block text-xs font-medium text-ink mb-1.5">
                  {t.auth.confirmPasswordLabel}
                </label>
                <input
                  id="reg-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                />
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
              <div>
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
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="h-10 w-full rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
            >
              {busy ? t.common.loading : t.auth.tabRegister}
            </button>
          </form>}
        </div>
      )}

      {/* PASSWORD RECOVERY */}
      {mode === 'recovery' && (
        <div className="rounded-lg border border-border bg-card p-6 space-y-5">
          {isRecoverySession && (
            <p className="text-xs leading-relaxed text-ink-muted">{t.auth.recoverySessionWarning}</p>
          )}

          {recStep === 1 && (
            <form onSubmit={handleSendRecoveryLink} className="space-y-4">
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
                disabled={busy || resendSeconds > 0}
                className="h-10 w-full rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
              >
                {busy ? t.common.loading : t.auth.sendRecoveryLinkButton}
              </button>
            </form>
          )}

          {resendSeconds > 0 && recStep === 1 && (
            <p className="text-xs text-ink-muted" role="status">
              {t.auth.resendWait.replace('{seconds}', String(resendSeconds))}
            </p>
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
                    minLength={portalEntry === 'admin' ? 12 : 8}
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
                setError(null);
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
                setError(null);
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
