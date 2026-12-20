import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import {
  decideProviderApplication, getAdminProviderApplications, getApplicationEvidence,
  openApplicationEvidence, publishProviderApplication, type ProviderApplication, type EvidenceFile,
} from '../services/providerApplicationsService';

export function ProviderApplicationsPanel() {
  const { language } = useLanguage();
  const [rows, setRows] = useState<ProviderApplication[]>([]);
  const [files, setFiles] = useState<Record<string, EvidenceFile[]>>({});
  const [review, setReview] = useState<Record<string, string>>({});
  const [verification, setVerification] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const rw = language === 'rw'; const fr = language === 'fr';
  const c = rw ? {
    title:'Ubusabe bw’Abatanga Ubufasha',empty:'Nta busabe burahari.',review:'Ibisobanuro by’isuzuma (inyuguti 10 nibura)',approve:'Emeza',reject:'Anga',verify:'Ibisobanuro by’igenzura (inyuguti 10 nibura)',publish:'Emeza kandi utangaze',docs:'Inyandiko',open:'Fungura',none:'Nta nyandiko zashyizweho',fail:'Igikorwa nticyakunze. Ongera ugerageze.',saved:'Byabitswe',pending:'Birategereje',approved:'Byemewe',rejected:'Byanzwe'
  } : fr ? {
    title:'Candidatures des prestataires',empty:'Aucune candidature.',review:'Notes d’examen (10 caractères minimum)',approve:'Approuver',reject:'Refuser',verify:'Notes de vérification (10 caractères minimum)',publish:'Vérifier et publier',docs:'Justificatifs',open:'Ouvrir',none:'Aucun document',fail:'Action impossible. Réessayez.',saved:'Enregistré',pending:'En attente',approved:'Approuvée',rejected:'Refusée'
  } : {
    title:'Support Provider applications',empty:'No applications found.',review:'Review notes (at least 10 characters)',approve:'Approve',reject:'Reject',verify:'Verification notes (at least 10 characters)',publish:'Verify and publish',docs:'Evidence',open:'Open',none:'No evidence uploaded',fail:'Action failed. Please retry.',saved:'Saved',pending:'Pending',approved:'Approved',rejected:'Rejected'
  };
  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    const result = await getAdminProviderApplications();
    if (result.error || !result.data) { setError(c.fail); setLoading(false); return; }
    setRows(result.data);
    const evidence = await Promise.all(result.data.map(async app => {
      const result = await getApplicationEvidence(app);
      return [app.id, result.data ?? []] as const;
    }));
    setFiles(Object.fromEntries(evidence)); setLoading(false);
  }, [c.fail]);
  useEffect(() => { void refresh(); }, [refresh]);
  const decide = async (app: ProviderApplication, decision: 'approved' | 'rejected') => {
    const notes = (review[app.id] ?? '').trim();
    if (notes.length < 10) { setError(c.fail); return; }
    setBusy(app.id); setError(''); setNotice('');
    const result = await decideProviderApplication(app.id, decision, notes);
    if (result.error) setError(c.fail); else { setNotice(c.saved); await refresh(); }
    setBusy('');
  };
  const publish = async (app: ProviderApplication) => {
    const notes = (verification[app.id] ?? '').trim();
    if (notes.length < 10 || !(files[app.id] ?? []).length) { setError(c.fail); return; }
    setBusy(app.id); setError(''); setNotice('');
    const result = await publishProviderApplication(app.id, notes);
    if (result.error) setError(c.fail); else { setNotice(c.saved); await refresh(); }
    setBusy('');
  };
  const open = async (file: EvidenceFile) => {
    const result = await openApplicationEvidence(file.path);
    if (result.url) window.open(result.url, '_blank', 'noopener,noreferrer');
    else setError(c.fail);
  };
  return <section className="space-y-5">
    <h2 className="font-serif text-xl font-semibold">{c.title}</h2>
    {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded border border-border bg-brand-pale p-3 text-sm">{notice}</p>}
    {loading ? <p>…</p> : rows.length === 0 ? <p className="rounded-lg border border-border bg-card p-6 text-sm text-ink-muted">{c.empty}</p> :
      <div className="space-y-4">{rows.map(app => <article key={app.id} className="space-y-4 rounded-lg border border-border bg-card p-5">
        <div className="flex flex-wrap justify-between gap-3"><div>
          <h3 className="font-semibold">{app.organization_name}</h3>
          <p className="text-xs text-ink-muted">{app.contact_email} · {app.phone} · {app.address}</p>
          <p className="text-xs text-ink-muted">{app.provider_type === 'institution' ? (fr ? 'Établissement' : rw ? 'Ikigo' : 'Institution') : (fr ? 'Professionnel indépendant' : rw ? 'Inzobere yigenga' : 'Independent professional')}</p>
        </div><span className="rounded-full border border-border px-3 py-1 text-xs">{app.application_status === 'pending' ? c.pending : app.application_status === 'approved' ? c.approved : c.rejected}{app.publicly_listed_at ? ' · Published' : ''}</span></div>
        <p className="text-sm text-ink-muted">{app.description}</p>
        <div className="text-xs">{c.docs}: {(files[app.id] ?? []).length ? (files[app.id] ?? []).map(file => <button key={file.path} type="button" onClick={() => void open(file)} className="ml-2 text-brand underline">{file.name} ({c.open})</button>) : c.none}</div>
        {app.application_status === 'pending' && <div className="space-y-3 border-t border-border pt-3">
          <textarea className="w-full rounded-md border border-border bg-surface p-3 text-sm" rows={2} minLength={10} value={review[app.id] ?? ''} onChange={e => setReview({...review,[app.id]:e.target.value})} placeholder={c.review} />
          <div className="flex gap-2"><button type="button" disabled={busy === app.id} onClick={() => void decide(app,'approved')} className="rounded-md bg-brand px-4 py-2 text-sm text-white disabled:opacity-50">{c.approve}</button><button type="button" disabled={busy === app.id} onClick={() => void decide(app,'rejected')} className="rounded-md border border-border px-4 py-2 text-sm disabled:opacity-50">{c.reject}</button></div>
        </div>}
        {app.application_status === 'approved' && !app.publicly_listed_at && <div className="space-y-3 border-t border-border pt-3">
          <textarea className="w-full rounded-md border border-border bg-surface p-3 text-sm" rows={2} minLength={10} value={verification[app.id] ?? ''} onChange={e => setVerification({...verification,[app.id]:e.target.value})} placeholder={c.verify} />
          <button type="button" disabled={busy === app.id || !(files[app.id] ?? []).length} onClick={() => void publish(app)} className="rounded-md bg-brand px-4 py-2 text-sm text-white disabled:opacity-50">{c.publish}</button>
        </div>}
      </article>)}</div>}
  </section>;
}
