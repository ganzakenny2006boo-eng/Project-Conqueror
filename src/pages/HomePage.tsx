import { ArrowRight, Check, ShieldCheck } from 'lucide-react';
import { BrandEmblem } from '../components/BrandMark';
import heroImage from '../assets/images/rwanda_student_smartphone_1797239127909.jpg';
import communityImage from '../assets/images/rwanda_community_dialogue_1797237957979.jpg';
import healthcareImage from '../assets/images/rwanda_healthcare_listening_1797237956942.jpg';
import { useLanguage } from '../context/LanguageContext';
import { Link } from '../routes/RouterContext';

const HERO_IMAGE = heroImage;
const COMMUNITY_IMAGE = communityImage;
const HEALTHCARE_IMAGE = healthcareImage;

export function HomePage() {
  const { t } = useLanguage();

  return (
    <div className="bg-surface text-ink">
      {/* Hero Section */}
      <section className="border-b border-border bg-card">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
          <div className="grid items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-between gap-6 lg:col-span-6">
              <div className="space-y-5">
                <div className="flex items-center gap-2.5">
                  <BrandEmblem className="h-6 w-6 shrink-0" />
                  <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                    {t.home.kicker}
                  </p>
                </div>
                <h1 className="font-serif text-[clamp(2.25rem,4vw,3.5rem)] font-semibold leading-[1.1] tracking-tight text-ink">
                  {t.home.heroTitle}
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
                  {t.home.heroSubtitle}
                </p>
              </div>

              <div className="space-y-5 pt-2">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    to="/auth/citizen"
                    className="inline-flex h-11 items-center gap-2 rounded-md bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover transition-colors whitespace-nowrap"
                  >
                    <span>{t.home.primaryCta}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/auth/citizen"
                    className="inline-flex h-11 items-center rounded-md border border-border bg-surface px-5 text-sm font-medium text-ink hover:border-brand transition-colors whitespace-nowrap"
                  >
                    {t.home.secondaryCta}
                  </Link>
                  <Link
                    to="/auth/citizen?mode=register"
                    className="inline-flex h-11 items-center rounded-md border border-brand/40 bg-card px-5 text-sm font-semibold text-brand hover:border-brand transition-colors whitespace-nowrap"
                  >
                    {t.auth.tabRegister}
                  </Link>
                </div>
                <p className="border-t border-border pt-4 text-xs leading-relaxed text-ink-muted">
                  {t.home.disclaimerBanner}
                </p>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 w-full overflow-hidden rounded-lg border border-border bg-brand-pale sm:h-96 lg:h-full lg:min-h-[400px]">
                <img
                  src={HERO_IMAGE}
                  alt={t.home.heroImageAlt}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-[50%_20%]"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How the platform works */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="max-w-2xl space-y-3">
          <h2 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
            {t.home.howItWorksTitle}
          </h2>
          <p className="text-base leading-relaxed text-ink-muted">{t.home.howItWorksIntro}</p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {t.home.steps.map((step) => (
            <article
              key={step.title}
              className="rounded-lg border border-border bg-card p-6 space-y-2.5"
            >
              <h3 className="font-serif text-lg font-semibold text-ink">{step.title}</h3>
              <p className="text-sm leading-relaxed text-ink-muted">{step.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Citizens & Support Providers Split */}
      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-16">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-border bg-brand-pale">
                <img
                  src={COMMUNITY_IMAGE}
                  alt={t.home.communityImageAlt}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center"
                />
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:col-span-7">
              <div className="flex flex-col justify-between rounded-lg border border-border bg-surface p-7 space-y-6">
                <div className="space-y-3">
                  <h2 className="font-serif text-2xl font-semibold text-ink">
                    {t.home.citizenSectionTitle}
                  </h2>
                  <p className="text-sm leading-relaxed text-ink-muted">{t.home.citizenSectionBody}</p>
                </div>
                <div>
                  <Link
                    to="/auth/citizen"
                    className="inline-flex h-10 items-center gap-2 rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover transition-colors whitespace-nowrap"
                  >
                    <span>{t.home.citizenSectionAction}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-lg border border-border bg-surface p-7 space-y-6">
                <div className="space-y-3">
                  <h2 className="font-serif text-2xl font-semibold text-ink">
                    {t.home.providerSectionTitle}
                  </h2>
                  <p className="text-sm leading-relaxed text-ink-muted">{t.home.providerSectionBody}</p>
                </div>
                <div>
                  <Link
                    to="/apply/provider"
                    className="inline-flex h-10 items-center gap-2 rounded-md border border-border bg-card px-5 text-sm font-semibold text-ink hover:border-brand transition-colors whitespace-nowrap"
                  >
                    <span>{t.home.providerSectionAction}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Privacy & Consent Section */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="grid items-stretch gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="h-72 w-full overflow-hidden rounded-lg border border-border bg-brand-pale sm:h-80 lg:h-full">
              <img
                src={HEALTHCARE_IMAGE}
                alt={t.home.privacyImageAlt}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </div>
          </div>

          <div className="flex flex-col justify-center space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-brand">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              <span>{t.home.privacySectionTitle}</span>
            </div>
            <p className="text-base leading-relaxed text-ink-muted">{t.home.privacySectionBody}</p>
            <ul className="space-y-3 border-t border-border pt-5">
              {t.home.privacyPoints.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm text-ink">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Help & Guidance Section */}
      <section className="border-t border-border bg-brand-pale/50 dark:bg-card">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-serif text-xl font-semibold text-ink">{t.home.contactTitle}</h2>
              <p className="text-sm leading-relaxed text-ink-muted">{t.home.contactBody}</p>
              <p className="text-xs text-ink-muted">{t.home.contactNote}</p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/providers"
                className="inline-flex h-10 items-center rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover transition-colors whitespace-nowrap"
              >
                {t.nav.providers}
              </Link>
              <Link
                to="/services"
                className="inline-flex h-10 items-center rounded-md border border-border bg-card px-5 text-sm font-medium text-ink hover:border-brand transition-colors whitespace-nowrap"
              >
                {t.nav.services}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
