import { BrandLogo } from '../components/BrandMark';
import { useLanguage } from '../context/LanguageContext';
import { Link } from '../routes/RouterContext';

export function LegalPage({ doc }: { doc: 'privacy' | 'terms' | 'accessibility' }) {
  const { t } = useLanguage();

  const title =
    doc === 'privacy'
      ? t.legal.privacyTitle
      : doc === 'terms'
        ? t.legal.termsTitle
        : t.legal.accessibilityTitle;

  const paragraphs =
    doc === 'privacy'
      ? t.legal.privacyBody
      : doc === 'terms'
        ? t.legal.termsBody
        : t.legal.accessibilityBody;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:py-16 space-y-6">
      <div className="space-y-3">
        <BrandLogo size="sm" alt={t.meta.brandName} />
        <h1 className="font-serif text-3xl font-semibold text-ink">{title}</h1>
      </div>
      <div className="rounded-lg border border-border bg-card p-6 space-y-4">
        {paragraphs.map((paragraph) => (
          <p key={paragraph} className="text-base leading-relaxed text-ink-muted">
            {paragraph}
          </p>
        ))}
      </div>
      <div>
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
