import { Menu, Moon, Sun, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { Link, useRouter } from '../routes/RouterContext';
import type { LanguageCode } from '../types/database';
import { saveOwnLanguagePreference } from '../services/supabaseService';
import { BrandLogo } from './BrandMark';

export function Header() {
  const { pathname, navigate } = useRouter();
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { accountKind, user, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const invitationLabel = language === 'fr' ? 'Invitations' : language === 'rw' ? 'Ubutumire' : 'Invitations';

  const portalRoute =
    accountKind === 'provider_invitation_pending'
      ? '/provider/invitations'
      : accountKind === 'admin'
      ? '/admin'
      : accountKind === 'provider'
        ? '/portal/provider'
        : accountKind === 'citizen'
          ? '/dashboard/citizen'
          : '/auth/citizen';

  const portalLabel =
    accountKind === 'provider_invitation_pending'
      ? invitationLabel
      : accountKind === 'admin'
      ? t.nav.adminPortal
      : accountKind === 'provider'
        ? t.nav.providerPortal
        : accountKind === 'citizen'
          ? t.nav.dashboard
          : t.nav.signIn;

  const navItems = [
    { to: '/', label: t.nav.home },
    { to: '/providers', label: t.nav.providers },
    { to: '/services', label: t.nav.services },
    { to: '/apply/provider', label: t.nav.applyProvider },
    ...(user ? [{ to: '/provider/invitations', label: invitationLabel }] : []),
  ];

  const handleLanguageChange = (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    if (user) void saveOwnLanguagePreference(nextLang);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Official Project Conqueror Logo */}
        <Link
          to="/"
          aria-label={t.meta.brandName}
          className="flex items-center text-ink hover:opacity-90 transition-opacity shrink-0"
        >
          <BrandLogo size="md" alt={t.meta.brandName} />
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
          {navItems.map((item) => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                ariaCurrent={active ? 'page' : undefined}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 py-1 ${
                  active
                    ? 'border-brand text-ink'
                    : 'border-transparent text-ink-muted hover:text-ink hover:border-border'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Language, Theme, and Primary Action */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <label htmlFor="header-lang-select" className="sr-only">
            {t.nav.languageLabel}
          </label>
          <select
            id="header-lang-select"
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
            aria-label={t.nav.languageLabel}
            className="h-9 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-ink transition-colors hover:border-brand focus-visible:outline-2"
          >
            <option value="en">English (EN)</option>
            <option value="rw">Kinyarwanda (RW)</option>
            <option value="fr">Français (FR)</option>
          </select>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? t.nav.themeDark : t.nav.themeLight}
            title={theme === 'light' ? t.nav.themeDark : t.nav.themeLight}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-ink-muted hover:text-ink hover:border-brand transition-colors shrink-0"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          {user && accountKind !== 'anonymous' ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigate(portalRoute)}
                className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
              >
                {portalLabel}
              </button>
              <button
                type="button"
                onClick={() => signOut().then(() => navigate('/'))}
                className="h-9 rounded-md border border-border bg-card px-3 text-xs font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap shrink-0"
              >
                {t.nav.signOut}
              </button>
            </div>
          ) : (
            <Link
              to="/auth/citizen"
              className="inline-flex h-9 items-center justify-center rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.signIn}
            </Link>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? t.nav.closeMenu : t.nav.menu}
          className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface text-ink lg:hidden shrink-0"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-border bg-card px-4 py-4 lg:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
            {navItems.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-md px-3 py-2.5 text-sm font-medium ${
                    active ? 'bg-brand-pale text-brand' : 'text-ink hover:bg-surface'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
              aria-label={t.nav.languageLabel}
              className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-ink"
            >
              <option value="en">English (EN)</option>
              <option value="rw">Kinyarwanda (RW)</option>
              <option value="fr">Français (FR)</option>
            </select>

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-10 items-center gap-2 rounded-md border border-border bg-surface px-3 text-sm text-ink"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              <span>{theme === 'light' ? t.nav.themeDark : t.nav.themeLight}</span>
            </button>
          </div>

          <div className="mt-3 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                navigate(portalRoute);
              }}
              className="h-11 w-full rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              {portalLabel}
            </button>
            {user && accountKind !== 'anonymous' && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  signOut().then(() => navigate('/'));
                }}
                className="h-11 w-full rounded-md border border-border bg-surface px-4 text-sm font-medium text-ink"
              >
                {t.nav.signOut}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
