import { Check } from 'lucide-react';
import { BackendNotice } from '../components/BackendNotice';
import { useLanguage } from '../context/LanguageContext';
import { Link } from '../routes/RouterContext';

export function ProviderApplyPage() {
  const { t } = useLanguage();

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:py-14 space-y-8">
      <div className="space-y-3 border-b border-border pb-6">
        <h1 className="font-serif text-3xl font-semibold text-ink sm:text-4xl">{t.applyProvider.title}</h1>
        <p className="text-base leading-relaxed text-ink-muted">{t.applyProvider.subtitle}</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-6 space-y-4">
          <h2 className="font-serif text-lg font-semibold text-ink">{t.applyProvider.eligibleTypesTitle}</h2>
          <ul className="space-y-2.5 text-sm text-ink-muted">
            {t.applyProvider.eligibleTypes.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-lg border border-border bg-card p-6 space-y-4">
          <h2 className="font-serif text-lg font-semibold text-ink">{t.providerPortal.title}</h2>
          <p className="text-sm leading-relaxed text-ink-muted">{t.applyProvider.unifiedPortalNote}</p>
          <Link
            to="/auth/provider"
            className="inline-flex h-10 items-center rounded-md border border-border bg-surface px-4 text-sm font-medium text-ink hover:border-brand"
          >
            {t.nav.signIn}
          </Link>
        </section>
      </div>

      <BackendNotice
        title={t.applyProvider.backendNoticeTitle}
        body={t.applyProvider.backendNoticeBody}
      />

      <section className="rounded-lg border border-border bg-card p-6 space-y-5">
        <h2 className="font-serif text-xl font-semibold text-ink">{t.applyProvider.readinessTitle}</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1">
              {t.applyProvider.fields.organizationName}
            </label>
            <input
              type="text"
              disabled
              placeholder={t.applyProvider.placeholders.organizationName}
              className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink-muted opacity-70"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1">
              {t.applyProvider.fields.providerType}
            </label>
            <input
              type="text"
              disabled
              placeholder={t.applyProvider.placeholders.providerType}
              className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink-muted opacity-70"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1">
              {t.applyProvider.fields.contactEmail}
            </label>
            <input
              type="email"
              disabled
              placeholder={t.applyProvider.placeholders.contactEmail}
              className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink-muted opacity-70"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1">
              {t.applyProvider.fields.phone}
            </label>
            <input
              type="text"
              disabled
              placeholder={t.applyProvider.placeholders.phone}
              className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink-muted opacity-70"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-muted mb-1">
              {t.applyProvider.fields.address}
            </label>
            <input
              type="text"
              disabled
              placeholder={t.applyProvider.placeholders.address}
              className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink-muted opacity-70"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-muted mb-1">
              {t.applyProvider.fields.description}
            </label>
            <textarea
              rows={3}
              disabled
              placeholder={t.applyProvider.placeholders.description}
              className="w-full rounded-md border border-border bg-surface p-3 text-sm text-ink-muted opacity-70"
            />
          </div>
        </div>

        <button
          type="button"
          disabled
          className="h-10 rounded-md border border-border bg-surface px-5 text-sm font-medium text-ink-muted opacity-65 cursor-not-allowed"
        >
          {t.applyProvider.submitDisabledLabel}
        </button>
      </section>
    </div>
  );
}
