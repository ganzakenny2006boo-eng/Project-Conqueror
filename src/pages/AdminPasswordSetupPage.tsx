import { useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../routes/RouterContext';
import { getSupabaseClient } from '../lib/supabaseClient';

const copy = {
  en: {
    title: 'Secure your administrator account',
    current: 'Current password (leave blank if you entered through an invitation)',
    intro: 'Before opening the administrator workspace, replace your temporary setup password with a new private password.',
    password: 'New password',
    confirm: 'Confirm new password',
    save: 'Set my password',
    saving: 'Saving securely…',
    mismatch: 'The passwords do not match.',
    different: 'Choose a new password different from your current password.',
    minimum: 'Use at least 12 characters.',
    failed: 'Password setup could not be completed. Please try again.',
    success: 'Your password has been updated. Sign in again with your new password.',
    signOut: 'Sign out',
  },
  rw: {
    title: 'Rinda konti yawe y’ubuyobozi',
    current: 'Ijambo ry’ibanga ukoresha ubu (siga ubusa niba winjiye ukoresheje ubutumire)',
    intro: 'Mbere yo gufungura ahakorerwa ubuyobozi, simbuza ijambo ry’ibanga ry’agateganyo irindi rishya kandi ry’ibanga.',
    password: 'Ijambo ry’ibanga rishya',
    confirm: 'Emeza ijambo ry’ibanga rishya',
    save: 'Bika ijambo ry’ibanga',
    saving: 'Birabikwa mu mutekano…',
    mismatch: 'Amagambo y’ibanga ntahura.',
    different: 'Hitamo ijambo ry’ibanga rishya ritandukanye n’iryo ukoresha ubu.',
    minimum: 'Koresha inyuguti nibura 12.',
    failed: 'Ntibyashobotse kubika ijambo ry’ibanga. Ongera ugerageze.',
    success: 'Ijambo ry’ibanga ryarahinduwe. Ongera winjire ukoresheje irishya.',
    signOut: 'Sohoka',
  },
  fr: {
    title: 'Sécurisez votre compte administrateur',
    current: 'Mot de passe actuel (laisser vide après une invitation)',
    intro: 'Avant d’accéder à l’espace d’administration, remplacez le mot de passe temporaire par un nouveau mot de passe privé.',
    password: 'Nouveau mot de passe',
    confirm: 'Confirmer le nouveau mot de passe',
    save: 'Enregistrer mon mot de passe',
    saving: 'Enregistrement sécurisé…',
    mismatch: 'Les mots de passe ne correspondent pas.',
    different: 'Choisissez un mot de passe différent de votre mot de passe actuel.',
    minimum: 'Utilisez au moins 12 caractères.',
    failed: 'La configuration du mot de passe a échoué. Veuillez réessayer.',
    success: 'Votre mot de passe a été modifié. Reconnectez-vous avec le nouveau mot de passe.',
    signOut: 'Se déconnecter',
  },
} as const;

export function AdminPasswordSetupPage() {
  const { language } = useLanguage();
  const { signOut } = useAuth();
  const { navigate } = useRouter();
  const t = copy[language];
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (password.length < 12) { setError(t.minimum); return; }
    if (currentPassword && password === currentPassword) { setError(t.different); return; }
    if (password !== confirmation) { setError(t.mismatch); return; }
    const client = getSupabaseClient();
    if (!client) { setError(t.failed); return; }
    setBusy(true);
    const { data, error: invokeError } = await client.functions.invoke('complete-admin-password-setup', {
      body: { currentPassword, password },
    });
    setBusy(false);
    if (invokeError || data?.success !== true) { setError(t.failed); return; }
    setCurrentPassword('');
    setPassword('');
    setConfirmation('');
    setComplete(true);
  };

  const finish = async () => {
    await signOut();
    navigate('/auth/admin');
  };

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 items-center px-4 py-16">
      <section className="w-full space-y-6 border border-border bg-card p-6 sm:p-9">
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-widest text-brand">Project Conqueror · Administrator security</p>
          <h1 className="font-serif text-3xl font-semibold text-ink">{t.title}</h1>
          <p className="text-sm leading-6 text-ink-muted">{t.intro}</p>
        </div>
        {complete ? (
          <div className="space-y-4" role="status">
            <p className="rounded-md border border-green-300 p-3 text-sm text-green-800">{t.success}</p>
            <button type="button" onClick={()=>void finish()} className="h-11 rounded-md bg-brand px-5 text-sm font-semibold text-white">{t.signOut}</button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <label className="block space-y-1 text-sm font-medium text-ink">
              <span>{t.current}</span>
              <input type="password" autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} className="h-11 w-full rounded-md border border-border bg-surface px-3 text-ink" />
            </label>
            <label className="block space-y-1 text-sm font-medium text-ink">
              <span>{t.password}</span>
              <input type="password" required minLength={12} maxLength={128} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="h-11 w-full rounded-md border border-border bg-surface px-3 text-ink" />
            </label>
            <label className="block space-y-1 text-sm font-medium text-ink">
              <span>{t.confirm}</span>
              <input type="password" required minLength={12} maxLength={128} autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)} className="h-11 w-full rounded-md border border-border bg-surface px-3 text-ink" />
            </label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="h-11 w-full rounded-md bg-brand px-5 text-sm font-semibold text-white disabled:opacity-50">{busy ? t.saving : t.save}</button>
          </form>
        )}
      </section>
    </main>
  );
}
