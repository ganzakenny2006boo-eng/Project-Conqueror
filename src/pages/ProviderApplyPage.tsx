import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Link } from '../routes/RouterContext';
import { fetchOwnProviderApplication, fetchAccountNotifications, submitProviderApplication, type ProviderApplicationInput } from '../services/supabaseService';
import type { AccountNotificationRow, ProviderApplicationRow } from '../types/database';
import { getNotificationCopy } from '../translations';

const copy = {
  en: { signIn:'Sign in to apply', signInBody:'A verified account is required to submit and track an application.', form:'Application details', name:'Organisation or professional name', type:'Provider category', institution:'Institution (hospital, clinic or NGO)', independent:'Independent professional', email:'Official contact email', phone:'Telephone', website:'Website (optional)', address:'District and physical address', description:'Mental-health support services', registration:'Organisation registration reference (required for institutions)', credential:'Professional credential reference (required for independent professionals)', directoryPending:'Your provider account is active, but your profile is not publicly listed yet. An administrator must complete a separate verification and publication review.', directoryPublished:'Your provider profile has passed the separate verification review and is publicly listed.', submit:'Submit application', pendingLabel:'Pending', approvedLabel:'Approved', rejectedLabel:'Rejected', pending:'Your application is awaiting review.', approved:'Your application was approved. Your Support Provider access is active.', rejected:'Your application was not approved. Review the feedback below before submitting a new application.', notes:'Administrator feedback', submitted:'Application submitted successfully.', loading:'Loading your application…', status:'Application status', created:'Submitted', required:'Please complete all required fields.', descHint:'Describe the support offered, intended service users and languages. Do not include patient information.', error:'We could not load or submit your application. Please try again.', },
  rw: { signIn:'Injira kugira ngo usabe', signInBody:'Ugomba kuba winjiye muri konti kugira ngo wohereze kandi ukurikirane ubusabe.', form:'Amakuru y’ubusabe', name:'Izina ry’ikigo cyangwa ry’umunyamwuga', type:'Icyiciro cy’utanga serivisi', institution:'Ikigo (ibitaro, ivuriro cyangwa umuryango)', independent:'Umunyamwuga wigenga', email:'Imeyili y’akazi', phone:'Telefone', website:'Urubuga (si ngombwa)', address:'Akarere n’aho ikigo giherereye', description:'Serivisi z’ubufasha bwo mu buzima bwo mu mutwe', registration:'Nomero y’iyandikisha ry’ikigo (ikenewe ku bigo)', credential:'Nomero y’impamyabumenyi y’umwuga (ikenewe ku banyamwuga bigenga)', directoryPending:'Konti yawe y’utanga serivisi irakora, ariko ntirashyirwa ku rutonde rusange. Umuyobozi agomba kubanza kurangiza igenzura no kwemeza ko ishyirwa ku rutonde.', directoryPublished:'Umwirondoro wawe wagenzuwe kandi washyizwe ku rutonde rusange.', submit:'Ohereza ubusabe', pendingLabel:'Birategereje', approvedLabel:'Byemejwe', rejectedLabel:'Byanzwe', pending:'Ubusabe bwawe burimo gusuzumwa.', approved:'Ubusabe bwawe bwemewe. Ubu ushobora gukoresha konti y’utanga serivisi.', rejected:'Ubusabe bwawe ntibwemerewe. Soma ibisobanuro mbere yo kongera gusaba.', notes:'Ibisobanuro by’umuyobozi', submitted:'Ubusabe bwoherejwe neza.', loading:'Turimo kureba ubusabe bwawe…', status:'Imiterere y’ubusabe', created:'Itariki bwoherejweho', required:'Uzuza amakuru yose asabwa.', descHint:'Sobanura serivisi mutanga, abazihabwa n’indimi mukoresha. Ntushyiremo amakuru y’abarwayi.', error:'Ntitwabashije kureba cyangwa kohereza ubusabe. Ongera ugerageze.', },
  fr: { signIn:'Connectez-vous pour postuler', signInBody:'Un compte authentifié est nécessaire pour envoyer et suivre une demande.', form:'Détails de la demande', name:'Nom de l’organisation ou du professionnel', type:'Catégorie du prestataire', institution:'Institution (hôpital, clinique ou ONG)', independent:'Professionnel indépendant', email:'Adresse e-mail professionnelle', phone:'Téléphone', website:'Site web (facultatif)', address:'District et adresse physique', description:'Services de soutien en santé mentale', registration:'Référence d’enregistrement (obligatoire pour les institutions)', credential:'Référence du titre professionnel (obligatoire pour les professionnels indépendants)', directoryPending:'Votre compte prestataire est actif, mais votre profil n’est pas encore public. Un administrateur doit effectuer une vérification et une publication distinctes.', directoryPublished:'Votre profil a passé la vérification distincte et figure maintenant dans l’annuaire public.', submit:'Envoyer la demande', pendingLabel:'En attente', approvedLabel:'Approuvée', rejectedLabel:'Rejetée', pending:'Votre demande est en cours d’examen.', approved:'Votre demande est approuvée. Votre accès prestataire est actif.', rejected:'Votre demande n’a pas été approuvée. Consultez le retour avant de soumettre une nouvelle demande.', notes:'Retour de l’administrateur', submitted:'Demande envoyée avec succès.', loading:'Chargement de votre demande…', status:'Statut de la demande', created:'Date d’envoi', required:'Veuillez remplir tous les champs obligatoires.', descHint:'Décrivez les services proposés, les bénéficiaires et les langues. N’incluez aucune information sur les patients.', error:'Impossible de charger ou d’envoyer votre demande. Veuillez réessayer.', },
} as const;

export function ProviderApplyPage() {
  const { language, t } = useLanguage();
  const { user, accountKind, refreshAccountRole } = useAuth();
  const c = copy[language];
  const [application, setApplication] = useState<ProviderApplicationRow | null>(null);
  const [notifications, setNotifications] = useState<AccountNotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [form, setForm] = useState<ProviderApplicationInput>({
    organizationName:'', providerType:'institution', contactEmail:user?.email ?? '', phone:'',
    website:'', address:'', description:'', registrationReference:'', professionalCredentialReference:'',
  });
  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    const [result, notificationResult] = await Promise.all([fetchOwnProviderApplication(), fetchAccountNotifications(user.id)]);
    if (result.error) setError(c.error);
    else setApplication(result.data);
    setNotifications((notificationResult.data ?? []).filter((n) => (n.notification_type ?? '').startsWith('provider_application_')));
    setLoading(false);
  }, [user, c.error]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (user?.email) setForm((v) => ({...v, contactEmail: v.contactEmail || user.email || ''})); }, [user]);
  const update = (key: keyof ProviderApplicationInput, value: string) => setForm((v) => ({...v, [key]:value}));
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setSuccess(false);
    if (!form.organizationName.trim() || !form.contactEmail.trim() || !form.phone.trim() || !form.address.trim() || form.description.trim().length < 20 || (form.providerType === 'institution' && !form.registrationReference.trim()) || (form.providerType === 'independent_professional' && !form.professionalCredentialReference.trim())) { setError(c.required); return; }
    setBusy(true);
    const result = await submitProviderApplication(form);
    if (result.error) setError(c.error);
    else { setSuccess(true); await load(); }
    setBusy(false);
  };
  const field = (key: keyof ProviderApplicationInput, label: string, required = false, type = 'text') => (
    <label className="block text-sm text-ink-muted">{label}
      <input required={required} type={type} value={String(form[key] ?? '')} onChange={(e) => update(key, e.target.value)} maxLength={key === 'description' ? 3000 : 300} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink" />
    </label>
  );
  return <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
    <header className="space-y-2 border-b border-border pb-5"><h1 className="font-serif text-3xl font-semibold text-ink">{language === 'fr' ? 'Devenir prestataire de soutien' : language === 'rw' ? 'Saba kuba utanga serivisi z’ubufasha' : 'Apply to become a Support Provider'}</h1><p className="text-sm text-ink-muted">{language === 'fr' ? 'Les candidatures sont examinées avant toute activation ou publication dans l’annuaire.' : language === 'rw' ? 'Ubusabe busuzumwa mbere yo gufungura konti cyangwa gushyirwa ku rutonde rusange.' : 'Applications are reviewed before any account is activated or a provider is published in the directory.'}</p></header>
    {!user ? <section className="rounded-lg border border-border bg-card p-6"><p className="text-sm text-ink-muted">{c.signInBody}</p><Link to="/auth/citizen" className="mt-4 inline-flex rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white">{c.signIn}</Link></section> : loading ? <p className="text-sm text-ink-muted">{c.loading}</p> : <>
      {error && <p role="alert" className="rounded-md border border-red-300 p-3 text-sm text-red-700">{error}</p>}
      {success && <p role="status" className="rounded-md border border-green-300 p-3 text-sm text-green-800">{c.submitted}</p>}
      {notifications.length > 0 && <section className="space-y-2 rounded-lg border border-border bg-card p-5"><h2 className="font-serif text-lg font-semibold text-ink">{language === 'fr' ? 'Notifications' : language === 'rw' ? 'Ubutumwa' : 'Notifications'}</h2>{notifications.map((n) => { const notice = getNotificationCopy(n.notification_type, n.title, n.message, t); return <article key={n.id} className="border-t border-border pt-3"><p className="text-sm font-semibold text-ink">{notice.title}</p><p className="mt-1 text-sm text-ink-muted">{notice.message}</p></article>; })}</section>}
      {application && <section className="space-y-3 rounded-lg border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-serif text-xl font-semibold text-ink">{c.status}</h2><span className="rounded-full border border-border px-3 py-1 text-xs font-semibold uppercase">{application.application_status === 'pending' ? c.pendingLabel : application.application_status === 'approved' ? c.approvedLabel : c.rejectedLabel}</span></div>
        <p className="text-sm text-ink-muted">{application.application_status === 'pending' ? c.pending : application.application_status === 'approved' ? c.approved : c.rejected}</p>
        <p className="text-xs text-ink-muted">{c.created}: {new Date(application.created_at).toLocaleString(language)}</p>
        {application.application_status === 'approved' && <p className="rounded-md bg-surface p-3 text-sm text-ink-muted">{application.publicly_listed_at ? c.directoryPublished : c.directoryPending}</p>}
        {application.review_notes && <div className="rounded-md bg-surface p-4"><p className="text-xs font-semibold text-ink">{c.notes}</p><p className="mt-1 whitespace-pre-wrap text-sm text-ink-muted">{application.review_notes}</p></div>}
      </section>}
      {(!application || application.application_status === 'rejected') && accountKind !== 'provider' && <form onSubmit={handleSubmit} className="space-y-5 rounded-lg border border-border bg-card p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">{c.form}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {field('organizationName', c.name, true)}
          <label className="block text-sm text-ink-muted">{c.type}<select value={form.providerType} onChange={(e) => update('providerType', e.target.value)} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"><option value="institution">{c.institution}</option><option value="independent_professional">{c.independent}</option></select></label>
          {field('contactEmail', c.email, true, 'email')}{field('phone', c.phone, true, 'tel')}{field('website', c.website, false, 'url')}{field('address', c.address, true)}
          {field('registrationReference', c.registration, form.providerType === 'institution')}{field('professionalCredentialReference', c.credential, form.providerType === 'independent_professional')}
        </div>
        <label className="block text-sm text-ink-muted">{c.description}<textarea required minLength={20} maxLength={3000} rows={5} value={form.description} onChange={(e) => update('description', e.target.value)} className="mt-1 w-full rounded-md border border-border bg-surface p-3 text-sm text-ink" /><span className="mt-1 block text-xs">{c.descHint}</span></label>
        <button disabled={busy} className="h-11 rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">{busy ? c.loading : c.submit}</button>
      </form>}
      {application?.application_status === 'approved' && accountKind !== 'provider' && <button onClick={() => void refreshAccountRole()} className="rounded-md border border-border px-4 py-2 text-sm">{language === 'fr' ? 'Actualiser l’accès' : language === 'rw' ? 'Kuvugurura uburenganzira' : 'Refresh provider access'}</button>}
    </>}
  </div>;
}
