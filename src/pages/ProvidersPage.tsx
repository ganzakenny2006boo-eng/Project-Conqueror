import { Globe, Mail, MapPin, Phone, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner, StatusText } from '../components/StatusText';
import { useLanguage } from '../context/LanguageContext';
import { Link } from '../routes/RouterContext';
import { fetchVerifiedProviders, type SafeServiceError } from '../services/supabaseService';
import { formatServiceError } from '../translations';
import type { OrganizationRow } from '../types/database';
import { getPublicSupportContent } from '../data/publicSupportDirectory';

export function ProvidersPage() {
  const { t, language } = useLanguage();
  const publicContent = getPublicSupportContent(language);
  const [providers, setProviders] = useState<OrganizationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SafeServiceError | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  const loadProviders = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchVerifiedProviders();
    if (res.error) {
      setError(res.error);
      setProviders([]);
    } else {
      setProviders(res.data ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  const availableTypes = useMemo(() => {
    const types = new Set<string>();
    for (const p of providers) {
      if (p.provider_type) types.add(p.provider_type);
    }
    return Array.from(types).sort();
  }, [providers]);

  const filteredProposedProviders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publicContent.providers.filter((p) =>
      !q || p.name.toLowerCase().includes(q) || p.kind.toLowerCase().includes(q)
    );
  }, [publicContent.providers, searchQuery]);

  const filteredProviders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return providers.filter((p) => {
      if (typeFilter !== 'all' && p.provider_type !== typeFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q) ||
        (p.address ?? '').toLowerCase().includes(q) ||
        (p.provider_type ?? '').toLowerCase().includes(q)
      );
    });
  }, [providers, searchQuery, typeFilter]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14 space-y-8">
      <div className="space-y-3 border-b border-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand">
          {t.providersPage.unifiedCategoryNotice}
        </p>
        <h1 className="font-serif text-3xl font-semibold text-ink sm:text-4xl">{t.providersPage.title}</h1>
        <p className="max-w-3xl text-base leading-relaxed text-ink-muted">{t.providersPage.subtitle}</p>
        <Link to="/apply/provider" className="inline-flex h-10 items-center rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">{t.providersPage.emptyActionApply}</Link>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.providersPage.searchPlaceholder}
            aria-label={t.providersPage.searchPlaceholder}
            className="h-10 w-full rounded-md border border-border bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted"
          />
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="provider-type-filter" className="text-xs font-medium text-ink-muted whitespace-nowrap">
            {t.providersPage.typeFilterLabel}:
          </label>
          <select
            id="provider-type-filter"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-ink"
          >
            <option value="all">{t.common.filterAll}</option>
            {availableTypes.map((typeVal) => (
              <option key={typeVal} value={typeVal}>
                {typeVal}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={formatServiceError(error, t)} />}

      {loading ? (
        <div className="rounded-lg border border-border bg-card p-8 text-sm text-ink-muted">
          {t.common.loading}
        </div>
      ) : filteredProviders.length === 0 && filteredProposedProviders.length === 0 ? (
        <EmptyState
          title={t.providersPage.emptyTitle}
          description={t.providersPage.emptyBody}
          primaryAction={{ label: t.providersPage.emptyActionServices, to: '/services' }}
          secondaryAction={{ label: t.providersPage.emptyActionApply, to: '/apply/provider' }}
        />
      ) : (
        <>
        {filteredProviders.length > 0 && <div className="grid gap-6 md:grid-cols-2">
          {filteredProviders.map((provider) => (
            <article key={provider.id} className="rounded-lg border border-border bg-card p-6 space-y-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <span>{provider.provider_type || t.providersPage.title}</span>
                  <StatusText label={t.common.verifiedLabel} tone="success" />
                </div>
                <h2 className="font-serif text-xl font-semibold text-ink">{provider.name}</h2>
              </div>

              {provider.description && (
                <p className="text-sm leading-relaxed text-ink-muted">{provider.description}</p>
              )}

              <dl className="grid gap-2 border-t border-border pt-4 text-xs text-ink-muted">
                {provider.address && (
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <dt className="sr-only">{t.providersPage.address}</dt>
                    <dd>{provider.address}</dd>
                  </div>
                )}
                {provider.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <dt className="sr-only">{t.providersPage.contactEmail}</dt>
                    <dd>{provider.email}</dd>
                  </div>
                )}
                {provider.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <dt className="sr-only">{t.providersPage.contactPhone}</dt>
                    <dd className="tabular-nums">{provider.phone}</dd>
                  </div>
                )}
                {provider.website && (
                  <div className="flex items-center gap-2">
                    <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <dt className="sr-only">{t.providersPage.website}</dt>
                    <dd>
                      <a
                        href={provider.website.startsWith('http') ? provider.website : `https://${provider.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-brand underline hover:text-brand-hover"
                      >
                        {provider.website}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  to="/services"
                  className="inline-flex h-9 items-center rounded-md border border-border bg-surface px-4 text-xs font-medium text-ink hover:border-brand"
                >
                  {t.providersPage.viewServices}
                </Link>
                <Link
                  to="/dashboard/citizen"
                  className="inline-flex h-9 items-center rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover"
                >
                  {t.providersPage.requestSupport}
                </Link>
              </div>
            </article>
          ))}
        </div>}
        {filteredProposedProviders.length > 0 && (
          <section className="space-y-4" aria-labelledby="proposed-support-providers">
            <div className="border-b border-border pb-3 space-y-2">
              <h2 id="proposed-support-providers" className="font-serif text-2xl font-semibold text-ink">{publicContent.proposedProvidersTitle}</h2>
              <p className="max-w-3xl text-sm leading-relaxed text-ink-muted">{publicContent.proposedProvidersIntro}</p>
              <p className="text-xs leading-relaxed text-ink-muted">{publicContent.providerNotice}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {filteredProposedProviders.map((provider) => (
                <article key={provider.name} className="rounded-lg border border-dashed border-border bg-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-ink-muted">{provider.kind}</span>
                    <span className="rounded-sm border border-border px-2 py-1 text-[11px] font-medium text-ink-muted">{publicContent.providerStatus}</span>
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-ink">{provider.name}</h3>
                  <p className="text-xs text-ink-muted">{provider.status}</p>
                  <Link to="/auth/citizen" className="inline-flex h-9 items-center rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover">{t.providersPage.requestSupport}</Link>
                </article>
              ))}
              <article className="rounded-lg border border-dashed border-border bg-surface p-5 space-y-2">
                <h3 className="font-serif text-lg font-semibold text-ink">{publicContent.additionalClinics}</h3>
                <p className="text-sm leading-relaxed text-ink-muted">{publicContent.additionalClinicsDescription}</p>
              </article>
            </div>
          </section>
        )}
        </>
      )}
    </div>
  );
}
