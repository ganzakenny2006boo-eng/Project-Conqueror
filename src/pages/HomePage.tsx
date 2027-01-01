import { ArrowRight, Check, ShieldCheck } from 'lucide-react';
import { BrandEmblem } from '../components/BrandMark';
import heroImage from '../assets/images/rwanda_student_smartphone_1797239127909.jpg';
import communityImage from '../assets/images/rwanda_community_dialogue_1797237957979.jpg';
import healthcareImage from '../assets/images/rwanda_healthcare_listening_1797237956942.jpg';
import { useLanguage } from '../context/LanguageContext';
import { Link } from '../routes/RouterContext';

export function HomePage() {
  const { t } = useLanguage();

  return (
    <main className="overflow-hidden bg-surface text-ink">
      <section className="relative isolate">
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-brand-pale via-surface to-card" />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-2 lg:gap-16 lg:px-10 lg:py-20">
          <div className="max-w-2xl">
            <div className="mb-7 inline-flex items-center gap-3 rounded-full border border-brand/15 bg-card/80 px-4 py-2 shadow-sm">
              <BrandEmblem className="h-6 w-6" />
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-brand">{t.home.kicker}</span>
            </div>
            <h1 className="max-w-[13ch] font-serif text-5xl font-semibold leading-[1.04] tracking-tight text-ink sm:text-6xl lg:text-[4.4rem]">
              {t.home.heroTitle}
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-ink-muted sm:text-xl">
              {t.home.heroSubtitle}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/auth/citizen" className="inline-flex h-12 items-center gap-3 rounded-md bg-brand px-6 text-sm font-semibold text-white shadow-lg shadow-brand/15 transition hover:-translate-y-0.5 hover:bg-brand-hover">
                {t.home.primaryCta}<ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/providers" className="inline-flex h-12 items-center rounded-md border border-border bg-card px-6 text-sm font-semibold text-ink transition hover:border-brand hover:text-brand">
                {t.home.secondaryCta}
              </Link>
            </div>
            <p className="mt-7 max-w-lg border-l-2 border-brand/40 pl-4 text-sm leading-6 text-ink-muted">
              {t.home.disclaimerBanner}
            </p>
          </div>
          <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
            <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-brand/10 blur-2xl" />
            <div className="relative h-[390px] overflow-hidden rounded-2xl border border-white/60 bg-brand-pale shadow-2xl shadow-ink/10 sm:h-[500px]">
              <img src={heroImage} alt={t.home.heroImageAlt} referrerPolicy="no-referrer" className="h-full w-full object-cover object-[50%_20%]" />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/55 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 rounded-xl border border-white/30 bg-white/90 p-4 shadow-xl backdrop-blur-md sm:bottom-7 sm:left-7 sm:right-7 sm:p-5">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">Project Conqueror</p>
                <p className="mt-1 font-serif text-xl font-semibold text-[#121A16] sm:text-2xl">{t.meta.slogan}</p>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-3 hidden rounded-xl border border-border bg-card px-5 py-4 shadow-xl sm:block lg:-left-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{t.nav.services}</p>
              <p className="mt-1 text-sm font-semibold text-brand">{t.home.citizenSectionAction}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10 lg:py-24">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">{t.home.kicker}</p>
            <h2 className="mt-3 max-w-md font-serif text-3xl font-semibold leading-tight sm:text-4xl">{t.home.howItWorksTitle}</h2>
          </div>
          <p className="max-w-2xl text-base leading-7 text-ink-muted sm:text-lg">{t.home.howItWorksIntro}</p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {t.home.steps.map((step, index) => (
            <article key={step.title} className="group rounded-xl border border-border bg-card p-6 transition hover:-translate-y-1 hover:border-brand/40 hover:shadow-xl hover:shadow-ink/5 sm:p-8">
              <span className="font-mono text-sm font-semibold text-brand">0{index + 1}</span>
              <h3 className="mt-5 font-serif text-xl font-semibold">{step.title}</h3>
              <p className="mt-3 text-sm leading-7 text-ink-muted">{step.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-[#115434] text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-2 lg:items-center lg:px-10 lg:py-20">
          <div className="overflow-hidden rounded-2xl">
            <img src={communityImage} alt={t.home.communityImageAlt} referrerPolicy="no-referrer" className="h-[300px] w-full object-cover sm:h-[390px]" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <article className="rounded-xl border border-white/15 bg-white/10 p-6 backdrop-blur-sm">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/65">01</p>
              <h2 className="mt-4 font-serif text-2xl font-semibold">{t.home.citizenSectionTitle}</h2>
              <p className="mt-3 text-sm leading-7 text-white/80">{t.home.citizenSectionBody}</p>
              <Link to="/auth/citizen" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white hover:underline">
                {t.home.citizenSectionAction}<ArrowRight className="h-4 w-4" />
              </Link>
            </article>
            <article className="rounded-xl border border-white/15 bg-white/10 p-6 backdrop-blur-sm">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/65">02</p>
              <h2 className="mt-4 font-serif text-2xl font-semibold">{t.home.providerSectionTitle}</h2>
              <p className="mt-3 text-sm leading-7 text-white/80">{t.home.providerSectionBody}</p>
              <Link to="/apply/provider" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white hover:underline">
                {t.home.providerSectionAction}<ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:items-center lg:px-10 lg:py-24">
        <div className="order-2 lg:order-1">
          <div className="overflow-hidden rounded-2xl">
            <img src={healthcareImage} alt={t.home.privacyImageAlt} referrerPolicy="no-referrer" className="h-[300px] w-full object-cover object-top sm:h-[390px]" />
          </div>
        </div>
        <div className="order-1 lg:order-2">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-brand">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />{t.home.privacySectionTitle}
          </div>
          <p className="mt-5 text-base leading-8 text-ink-muted">{t.home.privacySectionBody}</p>
          <ul className="mt-7 space-y-4 border-t border-border pt-6">
            {t.home.privacyPoints.map((point) => (
              <li key={point} className="flex items-start gap-3 text-sm leading-6">
                <Check className="mt-1 h-4 w-4 shrink-0 text-brand" aria-hidden="true" /><span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-border bg-brand-pale">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-12 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-10">
          <div className="max-w-2xl">
            <h2 className="font-serif text-2xl font-semibold">{t.home.contactTitle}</h2>
            <p className="mt-2 text-sm leading-7 text-ink-muted">{t.home.contactBody}</p>
            <p className="mt-2 text-xs text-ink-muted">{t.home.contactNote}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link to="/providers" className="inline-flex h-11 items-center rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover">{t.nav.providers}</Link>
            <Link to="/services" className="inline-flex h-11 items-center rounded-md border border-border bg-card px-5 text-sm font-semibold text-ink hover:border-brand">{t.nav.services}</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
