import { useState } from 'react';
import { AlertTriangle, Pause, Play, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { Link } from '../routes/RouterContext';

type EmergencyContact = { number: string; label: string; group: 'urgent' | 'specialist' };

const copy = {
  en: {
    bannerLabel: 'EMERGENCY SUPPORT NOTICE',
    bannerText: 'Project Conqueror is not an emergency response service. If you are in immediate danger, call Rwanda emergency services directly.',
    pause: 'Pause scrolling', resume: 'Resume scrolling', dismiss: 'Dismiss emergency banner',
    pageTitle: 'Emergency Help in Rwanda',
    heading: 'Need immediate help?',
    notice: 'Project Conqueror is a mental-health support access, referral and appointment coordination platform. It is not an emergency response service and does not provide immediate crisis intervention.',
    instruction: 'If you or someone else is in immediate danger, experiencing a medical emergency, or needs urgent assistance, contact the appropriate emergency services in Rwanda directly or go to the nearest hospital emergency department. Do not wait for a response from Project Conqueror.',
    safety: 'Your safety comes first.',
    urgentTitle: 'Emergency and urgent assistance',
    specialistTitle: 'Specialist and other official public hotlines',
    call: 'Call',
    footer: 'For non-emergency mental-health support, you can return to Project Conqueror to explore support and referral options.',
    back: 'Return to Project Conqueror',
    sources: 'Contact information checked against official Government of Rwanda and Rwanda National Police listings. Numbers and services may change; consult the official sources for updates.',
    gov: 'Government of Rwanda emergency numbers',
    police: 'Rwanda National Police',
    contacts: [
      { number: '112', label: 'General emergency', group: 'urgent' },
      { number: '912', label: 'Ambulance (SAMU)', group: 'urgent' },
      { number: '111', label: 'Fire and rescue', group: 'urgent' },
      { number: '113', label: 'Traffic accidents', group: 'urgent' },
      { number: '110', label: 'Maritime emergencies', group: 'urgent' },
      { number: '116', label: 'Child Help Line', group: 'specialist' },
      { number: '3512', label: 'Gender-based violence support', group: 'specialist' },
      { number: '3511', label: 'Report abuse by a police officer', group: 'specialist' },
      { number: '114', label: 'Health services information', group: 'specialist' },
      { number: '118', label: 'Traffic police enquiries', group: 'specialist' },
      { number: '997', label: 'Anti-corruption hotline', group: 'specialist' },
    ] as EmergencyContact[],
  },
  rw: {
    bannerLabel: 'UBUTABAZI BWIHUTIRWA',
    bannerText: 'Project Conqueror si serivisi y’ubutabazi bwihuse. Niba uri mu kaga ako kanya, hamagara inzego z’ubutabazi mu Rwanda.',
    pause: 'Hagarika inyereka', resume: 'Komeza inyereka', dismiss: 'Funga ubutumwa bw’ubutabazi',
    pageTitle: 'Ubutabazi bwihuse mu Rwanda',
    heading: 'Ukeneye ubutabazi bwihuse?',
    notice: 'Project Conqueror ni urubuga ruhuza abantu na serivisi z’ubufasha bwo mu buzima bwo mu mutwe, kohereza ubusabe no guteganya gahunda. Ntirutanga ubutabazi bwihuse cyangwa ubufasha bw’ako kanya mu gihe cy’amage.',
    instruction: 'Niba wowe cyangwa undi muntu ari mu kaga ako kanya, afite ikibazo cy’ubuzima cyihutirwa cyangwa akeneye ubufasha bwihuse, hamagara inzego zibishinzwe mu Rwanda cyangwa ujye ku bitaro bikwegereye. Ntutegereze igisubizo cya Project Conqueror.',
    safety: 'Umutekano wawe ni wo uza mbere.',
    urgentTitle: 'Imirongo y’ubutabazi bwihuse',
    specialistTitle: 'Indi mirongo yihariye ya Leta',
    call: 'Hamagara',
    footer: 'Ku bufasha bwo mu buzima bwo mu mutwe butihutirwa, subira kuri Project Conqueror urebe uburyo bwo kubona ubufasha no koherezwa ku babutanga.',
    back: 'Subira kuri Project Conqueror',
    sources: 'Iyi mibare yagenzuwe ku mbuga za Leta y’u Rwanda na Polisi y’u Rwanda. Imibare na serivisi bishobora guhinduka; reba amakuru mashya ku mbuga zemewe.',
    gov: 'Imibare y’ubutabazi ya Leta y’u Rwanda',
    police: 'Polisi y’u Rwanda',
    contacts: [
      { number: '112', label: 'Ubutabazi rusange', group: 'urgent' },
      { number: '912', label: 'Ambilansi (SAMU)', group: 'urgent' },
      { number: '111', label: 'Inkongi y’umuriro no gutabara', group: 'urgent' },
      { number: '113', label: 'Impanuka zo mu muhanda', group: 'urgent' },
      { number: '110', label: 'Ubutabazi bwo mu mazi', group: 'urgent' },
      { number: '116', label: 'Umurongo w’ubufasha bw’abana', group: 'specialist' },
      { number: '3512', label: 'Ubufasha ku ihohoterwa rishingiye ku gitsina', group: 'specialist' },
      { number: '3511', label: 'Kumenyesha ihohoterwa rikozwe n’umupolisi', group: 'specialist' },
      { number: '114', label: 'Amakuru kuri serivisi z’ubuzima', group: 'specialist' },
      { number: '118', label: 'Ibibazo bya Polisi yo mu muhanda', group: 'specialist' },
      { number: '997', label: 'Umurongo wo kurwanya ruswa', group: 'specialist' },
    ] as EmergencyContact[],
  },
  fr: {
    bannerLabel: 'AVIS D’URGENCE',
    bannerText: 'Project Conqueror n’est pas un service d’intervention d’urgence. En cas de danger immédiat, appelez directement les services d’urgence au Rwanda.',
    pause: 'Mettre le défilement en pause', resume: 'Reprendre le défilement', dismiss: 'Masquer la bannière d’urgence',
    pageTitle: 'Aide d’urgence au Rwanda',
    heading: 'Besoin d’une aide immédiate ?',
    notice: 'Project Conqueror est une plateforme d’accès au soutien en santé mentale, d’orientation et de coordination de rendez-vous. Ce n’est pas un service d’intervention d’urgence et elle ne fournit pas de prise en charge immédiate en situation de crise.',
    instruction: 'Si vous ou une autre personne êtes en danger immédiat, faites face à une urgence médicale ou avez besoin d’une aide urgente, contactez directement les services d’urgence compétents au Rwanda ou rendez-vous au service des urgences de l’hôpital le plus proche. N’attendez pas une réponse de Project Conqueror.',
    safety: 'Votre sécurité passe avant tout.',
    urgentTitle: 'Urgences et assistance immédiate',
    specialistTitle: 'Lignes spécialisées et autres services publics',
    call: 'Appeler',
    footer: 'Pour un soutien en santé mentale qui ne relève pas d’une urgence, revenez sur Project Conqueror pour consulter les possibilités d’accompagnement et d’orientation.',
    back: 'Retourner à Project Conqueror',
    sources: 'Ces coordonnées ont été vérifiées auprès des listes officielles du Gouvernement du Rwanda et de la Police nationale du Rwanda. Les numéros et services peuvent changer ; consultez les sources officielles pour les mises à jour.',
    gov: 'Numéros d’urgence du Gouvernement du Rwanda',
    police: 'Police nationale du Rwanda',
    contacts: [
      { number: '112', label: 'Urgences générales', group: 'urgent' },
      { number: '912', label: 'Ambulance (SAMU)', group: 'urgent' },
      { number: '111', label: 'Incendie et secours', group: 'urgent' },
      { number: '113', label: 'Accidents de la circulation', group: 'urgent' },
      { number: '110', label: 'Urgences maritimes', group: 'urgent' },
      { number: '116', label: 'Ligne d’aide aux enfants', group: 'specialist' },
      { number: '3512', label: 'Soutien en cas de violences basées sur le genre', group: 'specialist' },
      { number: '3511', label: 'Signaler un abus commis par un policier', group: 'specialist' },
      { number: '114', label: 'Informations sur les services de santé', group: 'specialist' },
      { number: '118', label: 'Renseignements de la police routière', group: 'specialist' },
      { number: '997', label: 'Ligne anticorruption', group: 'specialist' },
    ] as EmergencyContact[],
  },
} as const;

export function EmergencySupportBanner({ onDismiss }: { onDismiss: () => void }) {
  const { language } = useLanguage();
  const t = copy[language];
  const [paused, setPaused] = useState(false);
  const urgent = t.contacts.filter((item) => item.group === 'urgent');

  return (
    <aside className="fixed inset-x-0 bottom-0 z-50 border-t border-red-950/20 bg-[#7F1D1D] text-white shadow-[0_-8px_24px_rgba(0,0,0,0.16)]" aria-label={t.bannerLabel}>
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-3 py-2.5 sm:px-5">
        <div className="flex shrink-0 items-center gap-2">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          <span className="hidden text-[11px] font-bold tracking-wider sm:inline">{t.bannerLabel}</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="emergency-marquee-track" style={{ animationPlayState: paused ? 'paused' : 'running' }}>
            {[0, 1].map((copyIndex) => (
              <div className="emergency-marquee-copy" key={copyIndex} aria-hidden={copyIndex === 1}>
                <span className="mr-6 text-xs font-medium">{t.bannerText}</span>
                {urgent.map((item) => (
                  <a key={item.number} href={`tel:${item.number}`} className="mr-6 inline-flex shrink-0 items-center gap-1.5 text-xs font-bold underline decoration-white/70 underline-offset-2 hover:decoration-white focus-visible:outline-white">
                    {item.label}: {item.number}
                  </a>
                ))}
                <Link to="/emergency" className="mr-10 inline-flex shrink-0 text-xs font-bold underline underline-offset-2">
                  {t.pageTitle}
                </Link>
              </div>
            ))}
          </div>
        </div>
        <button type="button" onClick={() => setPaused((value) => !value)} aria-pressed={paused} aria-label={paused ? t.resume : t.pause} title={paused ? t.resume : t.pause} className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-white/40 hover:bg-white/10">
          {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
        </button>
        <button type="button" onClick={onDismiss} aria-label={t.dismiss} title={t.dismiss} className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-white/40 hover:bg-white/10">
          <X className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}

export function EmergencyHelpPage() {
  const { language } = useLanguage();
  const t = copy[language];
  const urgent = t.contacts.filter((item) => item.group === 'urgent');
  const specialist = t.contacts.filter((item) => item.group === 'specialist');

  const renderContacts = (items: typeof t.contacts) => (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <article key={item.number} className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-4">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-ink">{item.label}</h3>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-ink">{item.number}</p>
          </div>
          <a href={`tel:${item.number}`} className="inline-flex shrink-0 items-center rounded-md bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand-hover focus-visible:outline-2">
            {t.call}
          </a>
        </article>
      ))}
    </div>
  );

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
      <header className="space-y-3">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-red-800">{t.pageTitle}</p>
        <h1 className="font-serif text-3xl font-semibold text-ink sm:text-4xl">{t.heading}</h1>
        <p className="max-w-3xl text-sm leading-7 text-ink-muted">{t.notice}</p>
        <p className="max-w-3xl text-sm leading-7 text-ink">{t.instruction}</p>
        <p className="font-semibold text-red-800">{t.safety}</p>
      </header>

      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-ink">{t.urgentTitle}</h2>
        {renderContacts(urgent)}
      </section>

      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-ink">{t.specialistTitle}</h2>
        {renderContacts(specialist)}
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-5">
        <p className="text-sm leading-6 text-ink-muted">{t.footer}</p>
        <Link to="/" className="inline-flex h-10 items-center rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">{t.back}</Link>
        <p className="text-xs leading-5 text-ink-muted">
          {t.sources}{' '}
          <a href="https://www.gov.rw/emergency" target="_blank" rel="noreferrer" className="underline underline-offset-2">{t.gov}</a>
          {' · '}
          <a href="https://www.police.gov.rw/" target="_blank" rel="noreferrer" className="underline underline-offset-2">{t.police}</a>
        </p>
      </section>
    </main>
  );
}
