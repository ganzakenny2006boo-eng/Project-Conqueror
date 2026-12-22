import { MapPin, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner, StatusText } from '../components/StatusText';
import { useLanguage } from '../context/LanguageContext';
import { Link } from '../routes/RouterContext';
import { fetchActivePublicServices, type SafeServiceError } from '../services/supabaseService';
import { formatServiceError } from '../translations';
import type { PublicServiceWithProvider } from '../types/database';
import { getSupportCategories } from '../data/publicSupportDirectory';

export function ServicesPage() {
  const { t, language } = useLanguage();
  const supportCategories = getSupportCategories(language);
  const [services, setServices] = useState<PublicServiceWithProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SafeServiceError | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchActivePublicServices();
    if (res.error) {
      setError(res.error);
      setServices([]);
    } else {
      setServices(res.data ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const s of services) {
      if (s.category) set.add(s.category);
    }
    return Array.from(set).sort();
  }, [services]);

  const locations = useMemo(() => {
    const set = new Set<string>();
    for (const s of services) {
      if (s.location) set.add(s.location);
    }
    return Array.from(set).sort();
  }, [services]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((s) => {
      if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
      if (locationFilter !== 'all' && s.location !== locationFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.description ?? '').toLowerCase().includes(q) ||
        (s.category ?? '').toLowerCase().includes(q) ||
        (s.location ?? '').toLowerCase().includes(q) ||
        (s.organization?.name ?? '').toLowerCase().includes(q)
      );
    });
  }, [services, searchQuery, categoryFilter, locationFilter]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14 space-y-8">
      <div className="space-y-3 border-b border-border pb-6">
        <h1 className="font-serif text-3xl font-semibold text-ink sm:text-4xl">{t.servicesPage.title}</h1>
        <p className="max-w-3xl text-base leading-relaxed text-ink-muted">{t.servicesPage.subtitle}</p>
        <p className="text-xs text-ink-muted">{t.servicesPage.noFeesNotice}</p>
      </div>

      <section className="space-y-4" aria-labelledby="support-category-heading">
        <div className="max-w-3xl space-y-2">
          <h2 id="support-category-heading" className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
            {language === 'rw' ? 'Ni iyihe serivisi y’ubufasha ushaka?' : language === 'fr' ? 'Quel type de soutien recherchez-vous ?' : 'What kind of support are you looking for?'}
          </h2>
          <p className="text-sm leading-relaxed text-ink-muted">
            {language === 'rw'
              ? 'Hitamo serivisi ushaka kubona. Ntusabwa gusobanura ikibazo cyawe cyangwa gutanga amakuru y’ubuvuzi.'
              : language === 'fr'
                ? 'Choisissez le service auquel vous souhaitez accéder. Vous n’avez pas à décrire un problème personnel ni à fournir des informations médicales.'
                : 'Choose the service you want to access. You do not need to describe a personal problem or provide medical information.'}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {supportCategories.map((category) => (
            <button
              key={category.value}
              type="button"
              aria-pressed={categoryFilter === category.value}
              onClick={() => setCategoryFilter(categoryFilter === category.value ? 'all' : category.value)}
              className={`rounded-lg border p-4 text-left transition-colors ${categoryFilter === category.value ? 'border-brand bg-brand/5 ring-1 ring-brand' : 'border-border bg-card hover:border-brand'}`}
            >
              <span className="block font-semibold text-ink">{category.title}</span>
              <span className="mt-2 block text-sm leading-relaxed text-ink-muted">{category.description}</span>
            </button>
          ))}
        </div>
        {categoryFilter !== 'all' && (
          <button type="button" onClick={() => setCategoryFilter('all')} className="text-sm font-medium text-brand underline">
            {language === 'rw' ? 'Reba serivisi zose' : language === 'fr' ? 'Voir tous les services' : 'Show all services'}
          </button>
        )}
      </section>

      <div className="grid gap-3 rounded-lg border border-border bg-card p-4 md:grid-cols-12">
        <div className="relative md:col-span-6">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.servicesPage.searchPlaceholder}
            aria-label={t.servicesPage.searchPlaceholder}
            className="h-10 w-full rounded-md border border-border bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted"
          />
        </div>

        <div className="md:col-span-3">
          <label htmlFor="service-category-filter" className="sr-only">
            {t.servicesPage.categoryFilterLabel}
          </label>
          <select
            id="service-category-filter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
          >
            <option value="all">
              {t.servicesPage.categoryFilterLabel}: {t.common.filterAll}
            </option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="service-location-filter" className="sr-only">
            {t.servicesPage.locationFilterLabel}
          </label>
          <select
            id="service-location-filter"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
          >
            <option value="all">
              {t.servicesPage.locationFilterLabel}: {t.common.filterAll}
            </option>
            {locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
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
      ) : filtered.length === 0 ? (
        <EmptyState
          title={t.servicesPage.emptyTitle}
          description={t.servicesPage.emptyBody}
          primaryAction={{ label: t.servicesPage.emptyActionProviders, to: '/providers' }}
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {filtered.map((service) => (
            <article key={service.id} className="rounded-lg border border-border bg-card p-6 space-y-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <span>{service.category || t.servicesPage.categoryLabel}</span>
                  <StatusText label={service.organization?.is_test_fixture ? "Test listing" : t.common.activeLabel} tone={service.organization?.is_test_fixture ? "neutral" : "success"} />
                </div>
                <h2 className="font-serif text-xl font-semibold text-ink">{service.name}</h2>
                {service.organization?.name && (
                  <p className="text-xs font-medium text-ink-muted">
                    {t.servicesPage.providerLabel}: {service.organization.name}{service.organization.is_test_fixture ? " · Test listing" : ""}
                  </p>
                )}
              </div>

              {service.description && (
                <p className="text-sm leading-relaxed text-ink-muted">{service.description}</p>
              )}

              {service.location && (
                <div className="flex items-center gap-2 text-xs text-ink-muted">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{service.location}</span>
                </div>
              )}

              <div className="border-t border-border pt-4">
                <Link
                  to="/dashboard/citizen"
                  className="inline-flex h-9 items-center rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover"
                >
                  {t.servicesPage.requestThisService}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
</div>
  );
}
