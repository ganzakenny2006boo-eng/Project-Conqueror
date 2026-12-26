import { useLanguage } from '../context/LanguageContext';
import { Link } from '../routes/RouterContext';
import type { LanguageCode } from '../types/database';
import { BrandLogo } from './BrandMark';

export function Footer() {
  const { language, setLanguage, t } = useLanguage();
  const emergencyLabel = language === 'rw' ? 'Ubutabazi bwihuse' : language === 'fr' ? 'Aide d’urgence' : 'Emergency help';

  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <div>
              <BrandLogo size="md" alt={t.meta.brandName} />
            </div>
            <p className="max-w-md text-sm leading-relaxed text-ink-muted">{t.home.footer.missionNote}</p>
            <p className="text-xs text-ink-muted">{t.home.disclaimerBanner}</p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {t.home.footer.platformCol}
            </h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/" className="text-ink-muted hover:text-ink transition-colors">
                  {t.nav.home}
                </Link>
              </li>
              <li>
                <Link to="/providers" className="text-ink-muted hover:text-ink transition-colors">
                  {t.nav.providers}
                </Link>
              </li>
              <li>
                <Link to="/services" className="text-ink-muted hover:text-ink transition-colors">
                  {t.nav.services}
                </Link>
              </li>
              <li>
                <Link to="/emergency" className="text-ink-muted hover:text-ink transition-colors">
                  {emergencyLabel}
                </Link>
              </li>
              <li>
                <Link to="/apply/provider" className="text-ink-muted hover:text-ink transition-colors">
                  {t.nav.applyProvider}
                </Link>
              </li>
              <li>
                <Link to="/auth/citizen" className="text-ink-muted hover:text-ink transition-colors">
                  {t.nav.signIn}
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {t.home.footer.legalCol}
            </h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/privacy" className="text-ink-muted hover:text-ink transition-colors">
                  {t.home.footer.privacy}
                </Link>
              </li>
              <li>
                <Link to="/terms" className="text-ink-muted hover:text-ink transition-colors">
                  {t.home.footer.terms}
                </Link>
              </li>
              <li>
                <Link to="/accessibility" className="text-ink-muted hover:text-ink transition-colors">
                  {t.home.footer.accessibility}
                </Link>
              </li>
            </ul>

            <div className="pt-3">
              <label htmlFor="footer-lang" className="block text-xs font-medium text-ink-muted mb-1.5">
                {t.nav.languageLabel}
              </label>
              <div className="inline-flex rounded-md border border-border bg-surface p-1">
                {(['en', 'rw', 'fr'] as LanguageCode[]).map((code) => (
                  <button
                    key={code}
                    id={code === 'en' ? 'footer-lang' : undefined}
                    type="button"
                    onClick={() => setLanguage(code)}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      language === code ? 'bg-brand text-white' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {code === 'en' ? 'English' : code === 'rw' ? 'Kinyarwanda' : 'Français'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-border pt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-ink-muted">
          <span>{t.home.footer.copyright}</span>
          <span>{t.meta.slogan}</span>
        </div>
      </div>
    </footer>
  );
}
