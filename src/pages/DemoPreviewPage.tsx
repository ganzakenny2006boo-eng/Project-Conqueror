import { useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { Link } from '../routes/RouterContext';

type DemoStep = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const copy = {
  en: {
    eyebrow: 'INTERACTIVE PREVIEW · FICTIONAL DATA',
    title: 'Try the referral journey',
    intro: 'Walk through a sample support request and appointment referral. Every action stays in this browser tab; nothing is sent to Project Conqueror or Supabase.',
    warning: 'DEMO ONLY — Amina Uwimana, the provider, ticket PC-DEMO-0042 and the RWF 5,000 example price are fictional. This preview does not create accounts, requests, appointments, notifications or database records.',
    citizen: 'Citizen', provider: 'Support provider', admin: 'Project Conqueror team',
    person: 'Amina Uwimana (fictional citizen)', org: 'Imanzi Wellbeing Centre (fictional provider)',
    ticket: 'PC-DEMO-0042', price: 'RWF 5,000 (example only)',
    stages: [
      ['1. Citizen request', 'A citizen describes the support they are looking for. In the real service, submitting a request requires sign-in and writes to the live database.'],
      ['2. Team prepares referral', 'An administrator reviews the request and prepares a draft referral to a verified support provider. No provider is registered in this demo.'],
      ['3. Citizen consent', 'The citizen sees which provider would receive the referral and must actively agree before any information is shared.'],
      ['4. Provider response', 'Only after consent, the assigned provider can review the limited referral details and respond.'],
      ['5. Price proposal', 'The team discusses the fee with the provider and enters the agreed proposal for the citizen to review.'],
      ['6. Citizen decision', 'The citizen can accept or decline the proposed price. The appointment is not confirmed automatically.'],
      ['7. Appointment confirmation', 'The team confirms the appointment only after provider approval, active citizen consent and citizen price acceptance.']
    ],
    status: ['Request prepared (demo)', 'Draft referral prepared (demo)', 'Consent granted (demo)', 'Provider approved (demo)', 'Example price proposed (demo)', 'Price accepted (demo)', 'Appointment confirmed (demo)'],
    next: ['Simulate request received', 'Prepare draft referral', 'Grant provider-specific consent', 'Simulate provider approval', 'Propose example price', 'Accept example price', 'Confirm example appointment'],
    back: 'Previous step', reset: 'Reset demo', nextStep: 'Next step', home: 'Back to website',
    complete: 'You have reached the end of the sample journey.',
    privacy: 'Privacy boundary in the real service: a provider should receive only the information needed for the referral, and only after the citizen consents.',
    noBackend: 'No backend connection · No sign-in · No saving · No real provider',
  },
  rw: {
    eyebrow: 'IGERAGEZA RYEREKANA UKO IKORA · AMAKURU YAHIMBWE',
    title: 'Gerageza urugendo rwo kohereza usaba ubufasha',
    intro: 'Kurikirana urugero rw’uko umuntu yasaba ubufasha hanyuma akoherezwa ku kigo. Ibikorwa byose biguma muri uru rupapuro; nta makuru ajya muri Project Conqueror cyangwa Supabase.',
    warning: 'URUGERO GUSA — Amina Uwimana, ikigo, nimero PC-DEMO-0042 n’igiciro cya RWF 5,000 ni amakuru yahimbwe. Nta konti, ubusabe, gahunda, butumwa cyangwa amakuru abikwa muri sisitemu.',
    citizen: 'Umuturage', provider: 'Utanga serivisi z’ubufasha', admin: 'Itsinda rya Project Conqueror',
    person: 'Amina Uwimana (umuturage w’icyitegererezo)', org: 'Imanzi Wellbeing Centre (ikigo cy’icyitegererezo)',
    ticket: 'PC-DEMO-0042', price: 'RWF 5,000 (urugero gusa)',
    stages: [
      ['1. Ubusabe bw’umuturage', 'Umuturage asobanura ubufasha akeneye. Muri sisitemu nyayo, kohereza ubusabe bisaba kwinjira kandi bikabikwa muri database.'],
      ['2. Itsinda ritegura kohereza', 'Umuyobozi asuzuma ubusabe agategura kohereza umuturage ku kigo cyemejwe. Nta kigo cyanditswe muri uru rugero.'],
      ['3. Uruhushya rw’umuturage', 'Umuturage abona ikigo azoherezwaho agatanga uruhushya mbere y’uko amakuru ye asangizwa icyo kigo.'],
      ['4. Igisubizo cy’ikigo', 'Nyuma y’uruhushya gusa, ikigo cyatoranyijwe gishobora kubona amakuru make akenewe no gusubiza.'],
      ['5. Igiciro gitangwa', 'Itsinda riganira n’ikigo ku giciro, hanyuma rigaha umuturage igiciro cyo gusuzuma.'],
      ['6. Icyemezo cy’umuturage', 'Umuturage ashobora kwemera cyangwa kwanga igiciro. Gahunda ntihita yemezwa.'],
      ['7. Kwemeza gahunda', 'Itsinda ryemeza gahunda ari uko ikigo cyemeye, uruhushya rukiriho kandi umuturage yemeye igiciro.']
    ],
    status: ['Ubusabe bwateguwe (urugero)', 'Kohereza byateguwe (urugero)', 'Uruhushya rwatanzwe (urugero)', 'Ikigo cyemeye (urugero)', 'Igiciro cyatanzwe (urugero)', 'Igiciro cyemewe (urugero)', 'Gahunda yemejwe (urugero)'],
    next: ['Erekana ko ubusabe bwakiriwe', 'Tegura kohereza', 'Tanga uruhushya', 'Erekana ko ikigo cyemeye', 'Tanga igiciro cy’urugero', 'Emera igiciro cy’urugero', 'Emeza gahunda y’urugero'],
    back: 'Subira inyuma', reset: 'Tangira bundi bushya', nextStep: 'Komeza', home: 'Subira ku rubuga',
    complete: 'Urugendo rw’icyitegererezo rurangiye.',
    privacy: 'Kurinda amakuru: ikigo kigomba kubona amakuru make akenewe gusa, kandi nyuma y’uko umuturage atanze uruhushya.',
    noBackend: 'Nta backend ihujwe · Nta kwinjira · Nta kubika · Nta kigo nyacyo',
  },
  fr: {
    eyebrow: 'APERÇU INTERACTIF · DONNÉES FICTIVES',
    title: 'Essayez le parcours d’orientation',
    intro: 'Suivez un exemple de demande de soutien et d’orientation vers un prestataire. Toutes les actions restent dans cet onglet ; aucune donnée n’est envoyée à Project Conqueror ou à Supabase.',
    warning: 'DÉMO UNIQUEMENT — Amina Uwimana, le prestataire, le ticket PC-DEMO-0042 et le prix de 5 000 RWF sont fictifs. Cet aperçu ne crée aucun compte, demande, rendez-vous, notification ni enregistrement.',
    citizen: 'Citoyen', provider: 'Prestataire de soutien', admin: 'Équipe Project Conqueror',
    person: 'Amina Uwimana (citoyenne fictive)', org: 'Imanzi Wellbeing Centre (prestataire fictif)',
    ticket: 'PC-DEMO-0042', price: '5 000 RWF (exemple uniquement)',
    stages: [
      ['1. Demande du citoyen', 'Le citoyen décrit le soutien recherché. Dans le vrai service, envoyer une demande nécessite une connexion et écrit dans la base de données active.'],
      ['2. Préparation de l’orientation', 'Un administrateur examine la demande et prépare un brouillon destiné à un prestataire vérifié. Aucun prestataire réel n’est inscrit dans cette démo.'],
      ['3. Consentement du citoyen', 'Le citoyen voit quel prestataire recevrait l’orientation et doit donner son accord avant tout partage d’informations.'],
      ['4. Réponse du prestataire', 'Après consentement uniquement, le prestataire désigné peut consulter les informations limitées et répondre.'],
      ['5. Proposition de prix', 'L’équipe discute du tarif avec le prestataire puis soumet une proposition au citoyen.'],
      ['6. Décision du citoyen', 'Le citoyen peut accepter ou refuser le prix proposé. Le rendez-vous n’est pas confirmé automatiquement.'],
      ['7. Confirmation du rendez-vous', 'L’équipe confirme uniquement après l’accord du prestataire, le consentement actif du citoyen et l’acceptation du prix.']
    ],
    status: ['Demande préparée (démo)', 'Orientation préparée (démo)', 'Consentement donné (démo)', 'Prestataire favorable (démo)', 'Prix proposé (démo)', 'Prix accepté (démo)', 'Rendez-vous confirmé (démo)'],
    next: ['Simuler la réception', 'Préparer le brouillon', 'Donner le consentement spécifique', 'Simuler l’accord du prestataire', 'Proposer un prix fictif', 'Accepter le prix fictif', 'Confirmer le rendez-vous fictif'],
    back: 'Étape précédente', reset: 'Réinitialiser', nextStep: 'Continuer', home: 'Retour au site',
    complete: 'Vous avez terminé le parcours de démonstration.',
    privacy: 'Limite de confidentialité : le prestataire ne doit recevoir que les informations nécessaires, et uniquement après le consentement du citoyen.',
    noBackend: 'Aucun backend · Aucune connexion · Aucune sauvegarde · Aucun vrai prestataire',
  },
};

export function DemoPreviewPage() {
  const { language } = useLanguage();
  const t = copy[language] ?? copy.en;
  const [step, setStep] = useState<DemoStep>(0);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
      <div className="space-y-3">
        <p className="text-xs font-semibold tracking-[0.16em] text-brand">{t.eyebrow}</p>
        <h1 className="font-serif text-3xl font-semibold text-ink sm:text-4xl">{t.title}</h1>
        <p className="max-w-3xl text-sm leading-7 text-ink-muted sm:text-base">{t.intro}</p>
      </div>

      <div className="rounded-md border border-amber-400/70 bg-amber-50 p-4 text-sm leading-6 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
        <strong className="block mb-1">DEMO / URUGERO / DÉMO</strong>
        {t.warning}
      </div>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-6 rounded-lg border border-border bg-card p-5 sm:p-7">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{t.stages[step][0]}</span>
            <span className="font-mono text-xs text-ink-muted">{step + 1} / 7</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-brand-pale">
            <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${((step + 1) / 7) * 100}%` }} />
          </div>
          <div className="space-y-3">
            <h2 className="font-serif text-2xl font-semibold text-ink">{t.stages[step][0]}</h2>
            <p className="text-sm leading-7 text-ink-muted">{t.stages[step][1]}</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="border-l-2 border-brand pl-3 py-1">
              <p className="text-[11px] uppercase tracking-wider text-ink-muted">{t.citizen}</p>
              <p className="mt-1 text-sm font-semibold text-ink">{t.person}</p>
            </div>
            <div className="border-l-2 border-border pl-3 py-1">
              <p className="text-[11px] uppercase tracking-wider text-ink-muted">{t.provider}</p>
              <p className="mt-1 text-sm font-semibold text-ink">{t.org}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-ink-muted">Ticket / Nimero / Référence</p>
              <p className="font-mono text-sm font-semibold text-ink">{t.ticket}</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[11px] uppercase tracking-wider text-ink-muted">Price / Igiciro / Prix</p>
              <p className="text-sm font-semibold text-ink">{step >= 4 ? t.price : '—'}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1) as DemoStep)} className="inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium text-ink disabled:opacity-40">
              <ArrowLeft className="h-4 w-4" /> {t.back}
            </button>
            {step < 6 ? (
              <button type="button" onClick={() => setStep((s) => Math.min(6, s + 1) as DemoStep)} className="inline-flex h-10 items-center gap-2 rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover">
                {t.next[step]} <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button type="button" onClick={() => setStep(0)} className="inline-flex h-10 items-center gap-2 rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover">
                <RotateCcw className="h-4 w-4" /> {t.reset}
              </button>
            )}
            <button type="button" onClick={() => setStep(0)} className="inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium text-ink">
              <RotateCcw className="h-4 w-4" /> {t.reset}
            </button>
          </div>
          {step === 6 && <p role="status" className="text-sm font-semibold text-brand">{t.complete}</p>}
        </div>

        <aside className="space-y-4">
          <div className="rounded-lg border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-brand"><ShieldCheck className="h-4 w-4" /> {t.admin}</div>
            <ol className="mt-4 space-y-3">
              {t.status.map((label, index) => (
                <li key={label} className="flex items-start gap-2 text-xs leading-5">
                  <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono ${index <= step ? 'bg-brand text-white' : 'bg-brand-pale text-ink-muted'}`}>{index + 1}</span>
                  <span className={index === step ? 'font-semibold text-ink' : 'text-ink-muted'}>{label}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-lg border border-border bg-surface p-5 text-xs leading-6 text-ink-muted">{t.privacy}</div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{t.noBackend}</p>
          <Link to="/" className="inline-flex text-sm font-semibold text-brand underline underline-offset-4">{t.home}</Link>
        </aside>
      </section>
    </main>
  );
}
