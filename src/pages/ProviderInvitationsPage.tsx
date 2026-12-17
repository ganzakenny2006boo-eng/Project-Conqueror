import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BackendNotice } from '../components/BackendNotice';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../routes/RouterContext';
import { Link } from '../routes/RouterContext';
import { getSupabaseClient } from '../lib/supabaseClient';
import {
  acceptProviderStaffInvitation,
  declineProviderStaffInvitation,
  fetchMyProviderStaffInvitations,
} from '../services/supabaseService';
import type { MyProviderStaffInvitationRow } from '../types/database';

const copy = {
  en: {
    title:'Support Provider invitations', intro:'Review invitations to join a Support Provider organisation. You decide whether to accept.',
    accept:'Accept invitation', decline:'Decline', loading:'Loading invitations…', empty:'You have no pending Support Provider invitations.',
    doctor:'Doctor / professional', staff:'Support staff', accepted:'Invitation accepted. Opening your provider workspace…',
    declined:'Invitation declined.', failed:'The invitation could not be processed.', expires:'Expires',
    signIn:'Sign in to review your invitations', back:'Back to sign in', passwordTitle:'Set your provider account password', passwordIntro:'Your invitation link verified your email. Set a private password before accepting the team invitation.', password:'New password', confirmPassword:'Confirm new password', savePassword:'Set password', savingPassword:'Saving password…', passwordMismatch:'The passwords do not match.', passwordMinimum:'Use at least 12 characters.', passwordDone:'Password saved. Sign in again with your new password to accept the invitation.', passwordFailed:'Password setup could not be completed. Please try again.', acceptAfterPassword:'Set password to accept',
  },
  rw: {
    title:'Ubutumire bwo kwinjira mu kigo gitanga ubufasha', intro:'Suzuma ubutumire bwo kwinjira mu kigo gitanga ubufasha. Ni wowe uhitamo kubwemera cyangwa kubwanga.',
    accept:'Emera ubutumire', decline:'Anga', loading:'Ubutumire burimo gufungurwa…', empty:'Nta butumire utegereje ufite.',
    doctor:'Muganga / inzobere', staff:'Umukozi w’ubufasha', accepted:'Ubutumire bwemewe. Turafungura konti yawe y’akazi…',
    declined:'Wanze ubutumire.', failed:'Ntibyashobotse gukora kuri ubu butumire.', expires:'Burangira',
    signIn:'Injira kugira ngo urebe ubutumire', back:'Subira ku kwinjira', passwordTitle:'Shyiraho ijambo ry’ibanga rya konti y’akazi', passwordIntro:'Ubutumire bwemeje imeli yawe. Shyiraho ijambo ry’ibanga bwite mbere yo kwemera ubutumire bwo kwinjira mu itsinda.', password:'Ijambo ry’ibanga rishya', confirmPassword:'Emeza ijambo ry’ibanga rishya', savePassword:'Bika ijambo ry’ibanga', savingPassword:'Birabikwa…', passwordMismatch:'Amagambo y’ibanga ntahura.', passwordMinimum:'Koresha inyuguti nibura 12.', passwordDone:'Ijambo ry’ibanga ryabitswe. Ongera winjire ukoresheje irishya kugira ngo wemere ubutumire.', passwordFailed:'Ntibyashobotse gushyiraho ijambo ry’ibanga. Ongera ugerageze.', acceptAfterPassword:'Shyiraho ijambo ry’ibanga kugira ngo wemere',
  },
  fr: {
    title:'Invitations de prestataires de soutien', intro:'Examinez les invitations à rejoindre une organisation de soutien. Vous décidez de les accepter ou de les refuser.',
    accept:'Accepter l’invitation', decline:'Refuser', loading:'Chargement des invitations…', empty:'Vous n’avez aucune invitation de prestataire en attente.',
    doctor:'Médecin / professionnel', staff:'Personnel de soutien', accepted:'Invitation acceptée. Ouverture de votre espace prestataire…',
    declined:'Invitation refusée.', failed:'Impossible de traiter cette invitation.', expires:'Expire le',
    signIn:'Connectez-vous pour consulter vos invitations', back:'Retour à la connexion', passwordTitle:'Définir le mot de passe de votre compte prestataire', passwordIntro:'Votre lien d’invitation a confirmé votre adresse e-mail. Définissez un mot de passe privé avant d’accepter l’invitation.', password:'Nouveau mot de passe', confirmPassword:'Confirmer le nouveau mot de passe', savePassword:'Définir le mot de passe', savingPassword:'Enregistrement…', passwordMismatch:'Les mots de passe ne correspondent pas.', passwordMinimum:'Utilisez au moins 12 caractères.', passwordDone:'Mot de passe enregistré. Reconnectez-vous avec votre nouveau mot de passe pour accepter l’invitation.', passwordFailed:'La configuration du mot de passe a échoué. Veuillez réessayer.', acceptAfterPassword:'Définir un mot de passe pour accepter',
  },
} as const;

export function ProviderInvitationsPage() {
  const { user, refreshAccountRole, signOut } = useAuth();
  const { language } = useLanguage();
  const { navigate } = useRouter();
  const t = copy[language];
  const [rows, setRows] = useState<MyProviderStaffInvitationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);

  const load = useCallback(async () => {
    if (!user) { setRows([]); setLoading(false); return; }
    setLoading(true);
    setError('');
    const result = await fetchMyProviderStaffInvitations();
    if (result.error) setError(t.failed);
    else setRows(result.data ?? []);
    setLoading(false);
  }, [user, t.failed]);

  useEffect(() => { void load(); }, [load]);

  const setInitialProviderPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(''); setMessage('');
    if (password.length < 12) { setError(t.passwordMinimum); return; }
    if (password !== passwordConfirmation) { setError(t.passwordMismatch); return; }
    const client = getSupabaseClient();
    if (!client) { setError(t.passwordFailed); return; }
    setPasswordBusy(true);
    const { data, error: invokeError } = await client.functions.invoke('complete-provider-staff-password-setup', {
      body: { password },
    });
    setPasswordBusy(false);
    if (invokeError || data?.success !== true) { setError(t.passwordFailed); return; }
    setPassword(''); setPasswordConfirmation('');
    setMessage(t.passwordDone);
    await signOut();
    navigate('/auth');
  };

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
        {!user ? <><BackendNotice title={t.signIn} body={t.back} /><Link to="/auth" className="text-sm font-semibold text-brand underline">{t.back}</Link></> : null}
        {message && <p role="status" className="border border-green-300 p-3 text-sm text-green-800">{message}</p>}
        {error && <p role="alert" className="border border-red-300 p-3 text-sm text-red-800">{error}</p>}
        {loading ? <p className="text-sm text-ink-muted">{t.loading}</p> : (
          <>
            {user?.app_metadata?.must_set_provider_password === true && rows.length > 0 && (
              <section className="space-y-4 border border-border bg-card p-6">
                <div><h2 className="font-serif text-xl font-semibold text-ink">{t.passwordTitle}</h2><p className="mt-2 text-sm leading-6 text-ink-muted">{t.passwordIntro}</p></div>
                <form onSubmit={setInitialProviderPassword} className="space-y-3">
                  <label className="block space-y-1 text-sm text-ink"><span>{t.password}</span><input type="password" required minLength={12} maxLength={128} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="h-11 w-full rounded-md border border-border bg-surface px-3"/></label>
                  <label className="block space-y-1 text-sm text-ink"><span>{t.confirmPassword}</span><input type="password" required minLength={12} maxLength={128} autoComplete="new-password" value={passwordConfirmation} onChange={e=>setPasswordConfirmation(e.target.value)} className="h-11 w-full rounded-md border border-border bg-surface px-3"/></label>
                  <button type="submit" disabled={passwordBusy} className="h-10 rounded-md bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">{passwordBusy ? t.savingPassword : t.savePassword}</button>
                </form>
              </section>
            )}
            {rows.length === 0 ? (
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
                    <button type="button" disabled={busyId===row.id || user?.app_metadata?.must_set_provider_password === true} onClick={()=>void accept(row.id)} className="h-10 rounded-md bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">{user?.app_metadata?.must_set_provider_password === true ? t.acceptAfterPassword : t.accept}</button>
                    <button type="button" disabled={busyId===row.id} onClick={()=>void decline(row.id)} className="h-10 rounded-md border border-border px-4 text-sm font-semibold text-ink disabled:opacity-50">{t.decline}</button>
                  </div>
                </article>)}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
