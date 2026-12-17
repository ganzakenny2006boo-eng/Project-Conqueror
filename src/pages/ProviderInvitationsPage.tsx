import { useCallback, useEffect, useState } from 'react';
import { BackendNotice } from '../components/BackendNotice';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../routes/RouterContext';
import { Link } from '../routes/RouterContext';
import {
  acceptProviderStaffInvitation,
  declineProviderStaffInvitation,
  fetchMyProviderStaffInvitations,
} from '../services/supabaseService';
import type { MyProviderStaffInvitationRow } from '../types/database';
import { formatServiceError } from '../translations';

const copy = {
  en: {
    title:'Support Provider invitations', intro:'Review invitations to join a verified or approved Support Provider organisation. You decide whether to accept.',
    accept:'Accept invitation', decline:'Decline', loading:'Loading invitations…', empty:'You have no pending Support Provider invitations.',
    doctor:'Doctor / professional', staff:'Support staff', accepted:'Invitation accepted. Opening your provider workspace…',
    declined:'Invitation declined.', failed:'The invitation could not be processed.', expires:'Expires',
    signIn:'Sign in to review your invitations', back:'Back to sign in',
  },
  rw: {
    title:'Ubutumire bwo kwinjira mu kigo gitanga ubufasha', intro:'Suzuma ubutumire bwo kwinjira mu kigo gitanga ubufasha. Ni wowe uhitamo kubwemera cyangwa kubwanga.',
    accept:'Emera ubutumire', decline:'Anga', loading:'Ubutumire burimo gufungurwa…', empty:'Nta butumire utegereje ufite.',
    doctor:'Muganga / inzobere', staff:'Umukozi w’ubufasha', accepted:'Ubutumire bwemewe. Turafungura konti yawe y’akazi…',
    declined:'Wanze ubutumire.', failed:'Ntibyashobotse gukora kuri ubu butumire.', expires:'Burangira',
    signIn:'Injira kugira ngo urebe ubutumire', back:'Subira ku kwinjira',
  },
  fr: {
    title:'Invitations de prestataires de soutien', intro:'Examinez les invitations à rejoindre une organisation de soutien. Vous décidez de les accepter ou de les refuser.',
    accept:'Accepter l’invitation', decline:'Refuser', loading:'Chargement des invitations…', empty:'Vous n’avez aucune invitation de prestataire en attente.',
    doctor:'Médecin / professionnel', staff:'Personnel de soutien', accepted:'Invitation acceptée. Ouverture de votre espace prestataire…',
    declined:'Invitation refusée.', failed:'Impossible de traiter cette invitation.', expires:'Expire le',
    signIn:'Connectez-vous pour consulter vos invitations', back:'Retour à la connexion',
  },
} as const;

export function ProviderInvitationsPage() {
  const { user, refreshAccountRole } = useAuth();
  const { language } = useLanguage();
  const { navigate } = useRouter();
  const t = copy[language];
  const [rows, setRows] = useState<MyProviderStaffInvitationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) { setRows([]); setLoading(false); return; }
    setLoading(true);
    const result = await fetchMyProviderStaffInvitations();
    if (result.error) setError(formatServiceError(result.error, { common: { unavailable: t.failed, permissionDenied: t.failed } } as never));
    else setRows(result.data ?? []);
    setLoading(false);
  }, [user, t.failed]);

  useEffect(() => { void load(); }, [load]);

  const accept = async (id: string) => {
    setBusyId(id); setError(''); setMessage('');
    const result = await acceptProviderStaffInvitation(id);
    setBusyId(null);
    if (result.error) { setError(t.failed); return; }
    setMessage(t.accepted);
    await refreshAccountRole();
    navigate('/portal/provider');
  };

  const decline = async (id: string) => {
    setBusyId(id); setError(''); setMessage('');
    const result = await declineProviderStaffInvitation(id);
    setBusyId(null);
    if (result.error) { setError(t.failed); return; }
    setMessage(t.declined);
    await load();
    await refreshAccountRole();
    navigate('/auth');
  };

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:py-16">
      <div className="space-y-6">
        <header className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-widest text-brand">Project Conqueror</p>
          <h1 className="font-serif text-3xl font-semibold text-ink">{t.title}</h1>
          <p className="max-w-2xl text-sm leading-6 text-ink-muted">{t.intro}</p>
        </header>
        {!user ? <BackendNotice title={t.signIn} body={<Link to="/auth" className="text-brand underline">{t.back}</Link>} /> : null}
        {message && <p role="status" className="border border-green-300 p-3 text-sm text-green-800">{message}</p>}
        {error && <p role="alert" className="border border-red-300 p-3 text-sm text-red-800">{error}</p>}
        {loading ? <p className="text-sm text-ink-muted">{t.loading}</p> : rows.length === 0 ? (
          <div className="border border-border bg-card p-6 text-sm text-ink-muted">{t.empty}</div>
        ) : (
          <div className="divide-y divide-border border border-border bg-card">
            {rows.map(row => <article key={row.id} className="space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-ink">{row.organization_name}</h2>
                  <p className="text-sm text-ink-muted">{row.member_role === 'doctor' ? t.doctor : t.staff}</p>
                  <p className="mt-1 text-xs text-ink-muted">{t.expires}: {new Date(row.expires_at).toLocaleDateString(language)}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button type="button" disabled={busyId===row.id} onClick={()=>void accept(row.id)} className="h-10 rounded-md bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">{t.accept}</button>
                <button type="button" disabled={busyId===row.id} onClick={()=>void decline(row.id)} className="h-10 rounded-md border border-border px-4 text-sm font-semibold text-ink disabled:opacity-50">{t.decline}</button>
              </div>
            </article>)}
          </div>
        )}
      </div>
    </main>
  );
}
