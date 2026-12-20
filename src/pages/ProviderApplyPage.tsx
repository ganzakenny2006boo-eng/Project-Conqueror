import { Check, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Link } from '../routes/RouterContext';
import { getOwnProviderApplication, submitProviderApplication, uploadProviderEvidence, type ProviderApplication } from '../services/providerApplicationsService';

export function ProviderApplyPage() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const [application, setApplication] = useState<ProviderApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [form, setForm] = useState({
    organizationName: '', providerType: 'institution' as 'institution' | 'independent_professional',
    contactEmail: user?.email ?? '', phone: '', website: '', address: '', description: '',
    registrationReference: '', professionalCredentialReference: '',
  });
  const rw = language === 'rw';
  const fr = language === 'fr';
  const copy = rw ? {
    credential: 'Nomero y’iyandikisha cyangwa icyemezo cy’umwuga', website: 'Urubuga (si ngombwa)',
    evidence: 'Inyandiko zemeza (PDF, JPG cyangwa PNG; ntirenze 10 MB)', submit: 'Ohereza ubusabe',
    upload: 'Ohereza inyandiko', pending: 'Ubusabe burimo gusuzumwa',
    approved: 'Ubusabe bwemewe; gutangazwa bisaba igenzura ryihariye.', rejected: 'Ubusabe bwanze',
    status: 'Imiterere y’ubusabe', login: 'Banza winjire kugira ngo wohereze ubusabe.',
    success: 'Ubusabe bwoherejwe kugira ngo busuzumwe.', uploaded: 'Inyandiko zohererejwe neza.',
    failed: 'Ntibyashobotse. Ongera ugerageze.', institution: 'Ikigo cyangwa umuryango',
    professional: 'Inzobere yigenga',
  } : fr ? {
    credential: 'Référence d’enregistrement ou justificatif professionnel', website: 'Site web (facultatif)',
    evidence: 'Justificatifs (PDF, JPG ou PNG ; 10 Mo maximum)', submit: 'Envoyer la candidature',
    upload: 'Téléverser les documents', pending: 'Candidature en cours d’examen',
    approved: 'Candidature approuvée ; publication soumise à une vérification distincte.', rejected: 'Candidature refusée',
    status: 'Statut de la candidature', login: 'Connectez-vous pour envoyer une candidature.',
    success: 'Candidature envoyée pour examen.', uploaded: 'Documents téléversés.',
    failed: 'Action impossible. Veuillez réessayer.', institution: 'Établissement ou organisation',
    professional: 'Professionnel indépendant',
  } : {
    credential: 'Registration reference or professional credential reference', website: 'Website (optional)',
    evidence: 'Supporting evidence (PDF, JPG or PNG; maximum 10 MB each)', submit: 'Submit application',
    upload: 'Upload evidence', pending: 'Application under review',
    approved: 'Application approved; public listing requires a separate verification decision.', rejected: 'Application rejected',
    status: 'Application status', login: 'Sign in before submitting an application.',
    success: 'Application submitted for administrator review.', uploaded: 'Evidence uploaded successfully.',
    failed: 'Action failed. Please try again.', institution: 'Institution or organisation',
    professional: 'Independent professional',
  };

  const refresh = async () => {
    if (!user) { setLoading(false); return; }
    const result = await getOwnProviderApplication();
    if (result.error) setError(t.common.requestFailedError);
    else setApplication(result.data);
    setLoading(false);
  };
  useEffect(() => { void refresh(); }, [user?.id]);

  const uploadFiles = async (id: string, selected: File[]) => {
    if (!user) return false;
    for (const file of selected) {
      const result = await uploadProviderEvidence(id, user.id, file);
      if (result.error) return false;
    }
    setFiles([]);
    return true;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    setSaving(true); setError(''); setMessage('');
    const result = await submitProviderApplication(form);
    if (result.error || !result.data) { setError(t.common.requestFailedError); setSaving(false); return; }
    const uploaded = await uploadFiles(result.data, files);
    await refresh();
    setMessage(uploaded ? copy.success : copy.success + ' ' + copy.failed);
    setSaving(false);
  };

  const handleUpload = async () => {
    if (!application || !files.length) return;
    setSaving(true); setError('');
    const uploaded = await uploadFiles(application.id, files);
    if (uploaded) setMessage(copy.uploaded); else setError(copy.failed);
    setSaving(false);
  };

  const label = 'mb-1 block text-xs font-medium text-ink-muted';
  const field = 'h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink';
  const canSubmit = !application || application.application_status === 'rejected';

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
      <header className="space-y-3 border-b border-border pb-6">
        <h1 className="font-serif text-3xl font-semibold text-ink sm:text-4xl">{t.applyProvider.title}</h1>
        <p className="text-base leading-relaxed text-ink-muted">{t.applyProvider.subtitle}</p>
      </header>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="space-y-4 rounded-lg border border-border bg-card p-6">
          <h2 className="font-serif text-lg font-semibold text-ink">{t.applyProvider.eligibleTypesTitle}</h2>
          <ul className="space-y-2.5 text-sm text-ink-muted">
            {t.applyProvider.eligibleTypes.map(item => <li key={item} className="flex items-start gap-2.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{item}</li>)}
          </ul>
        </section>
        <section className="space-y-4 rounded-lg border border-border bg-card p-6">
          <h2 className="font-serif text-lg font-semibold text-ink">{t.providerPortal.title}</h2>
          <p className="text-sm text-ink-muted">{t.applyProvider.unifiedPortalNote}</p>
          <Link to="/auth/provider" className="font-medium text-brand underline">{t.nav.signIn}</Link>
        </section>
      </div>
      {loading && <p className="text-sm text-ink-muted">{t.common.loading}</p>}
      {!user && <p className="rounded-lg border border-border bg-card p-5 text-sm">{copy.login} <Link to="/auth/provider" className="text-brand underline">{t.nav.signIn}</Link></p>}
      {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-md border border-border bg-brand-pale p-3 text-sm">{message}</p>}

      {application && application.application_status !== 'rejected' && (
        <section className="space-y-3 rounded-lg border border-border bg-card p-6">
          <h2 className="font-serif text-xl font-semibold">{copy.status}: {application.application_status}</h2>
          <p className="text-sm text-ink-muted">{application.application_status === 'pending' ? copy.pending : copy.approved}</p>
          {application.review_notes && <p className="text-sm text-ink-muted">{application.review_notes}</p>}
          {application.publicly_listed_at && <p className="text-sm font-medium text-brand">{fr ? 'Profil publié dans l’annuaire public.' : rw ? 'Umwirondoro watangajwe ku rubuga rusange.' : 'Profile published in the public directory.'}</p>}
          {application.application_status === 'pending' && <div className="space-y-3 border-t border-border pt-4">
            <label className={label}>{copy.evidence}</label>
            <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e => setFiles(Array.from(e.target.files ?? []))} />
            <button type="button" disabled={saving || !files.length} onClick={() => void handleUpload()} className="inline-flex h-10 items-center gap-2 rounded-md bg-brand px-4 text-sm text-white disabled:opacity-50"><Upload className="h-4 w-4" />{copy.upload}</button>
          </div>}
        </section>
      )}

      {canSubmit && user && !loading && (
        <form onSubmit={event => void handleSubmit(event)} className="space-y-5 rounded-lg border border-border bg-card p-6">
          <h2 className="font-serif text-xl font-semibold">{t.applyProvider.readinessTitle}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className={label}>{t.applyProvider.fields.organizationName}</label><input className={field} required minLength={2} maxLength={180} value={form.organizationName} onChange={e => setForm({...form, organizationName:e.target.value})} placeholder={t.applyProvider.placeholders.organizationName} /></div>
            <div><label className={label}>{t.applyProvider.fields.providerType}</label><select className={field} value={form.providerType} onChange={e => setForm({...form, providerType:e.target.value as 'institution'|'independent_professional'})}><option value="institution">{copy.institution}</option><option value="independent_professional">{copy.professional}</option></select></div>
            <div><label className={label}>{t.applyProvider.fields.contactEmail}</label><input className={field} type="email" required maxLength={254} value={form.contactEmail} onChange={e => setForm({...form, contactEmail:e.target.value})} /></div>
            <div><label className={label}>{t.applyProvider.fields.phone}</label><input className={field} required minLength={6} maxLength={40} value={form.phone} onChange={e => setForm({...form, phone:e.target.value})} /></div>
            <div className="sm:col-span-2"><label className={label}>{copy.website}</label><input className={field} type="url" maxLength={300} value={form.website} onChange={e => setForm({...form, website:e.target.value})} placeholder="https://" /></div>
            <div className="sm:col-span-2"><label className={label}>{t.applyProvider.fields.address}</label><input className={field} required minLength={3} maxLength={300} value={form.address} onChange={e => setForm({...form, address:e.target.value})} /></div>
            <div className="sm:col-span-2"><label className={label}>{t.applyProvider.fields.description}</label><textarea className="w-full rounded-md border border-border bg-surface p-3 text-sm" required minLength={20} maxLength={3000} rows={4} value={form.description} onChange={e => setForm({...form, description:e.target.value})} /></div>
            <div className="sm:col-span-2"><label className={label}>{copy.credential} *</label><input className={field} required minLength={2} maxLength={300} value={form.providerType === 'institution' ? form.registrationReference : form.professionalCredentialReference} onChange={e => setForm(form.providerType === 'institution' ? {...form,registrationReference:e.target.value} : {...form,professionalCredentialReference:e.target.value})} /></div>
            <div className="sm:col-span-2"><label className={label}>{copy.evidence}</label><input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e => setFiles(Array.from(e.target.files ?? []))} /><p className="mt-1 text-xs text-ink-muted">{fr ? 'Les documents restent privés et accessibles uniquement aux examinateurs autorisés.' : rw ? 'Inyandiko ziguma ari ibanga kandi zigaragara gusa ku basuzuma babyemerewe.' : 'Documents remain private and accessible only to authorised reviewers.'}</p></div>
          </div>
          <button type="submit" disabled={saving} className="h-10 rounded-md bg-brand px-5 text-sm font-medium text-white disabled:opacity-50">{saving ? t.common.loading : copy.submit}</button>
        </form>
      )}
    </div>
  );
}