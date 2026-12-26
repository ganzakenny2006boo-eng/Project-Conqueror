import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../routes/RouterContext';
import { getBackendClient } from '../lib/backendClient';

const copy = {
  en: {
    title: 'Finish administrator account setup',
    intro: 'Your password must first be changed using the Forgot Password link. Once you have signed in with that new password, complete the secure activation step below.',
    finish: 'Complete administrator setup',
    saving: 'Checking securely…',
    failed: 'Administrator setup could not be completed. Make sure you used the password reset link and signed in with the new password.',
    success: 'Your administrator account is now activated. Sign in again to open the administrator workspace.',
    signOut: 'Return to administrator sign in',
  },
  rw: {
    title: 'Soza imiterere ya konti y’ubuyobozi',
    intro: 'Banza uhindure ijambo ry’ibanga ukoresheje ahavuga “Wibagiwe ijambo ry’ibanga?”. Numara kongera kwinjira ukoresheje irishya, urangize igikorwa cyo gufungura konti hano.',
    finish: 'Soza gufungura konti y’ubuyobozi',
    saving: 'Biragenzurwa mu mutekano…',
    failed: 'Ntibyashobotse gufungura konti y’ubuyobozi. Emeza ko wakoresheje umurongo wo guhindura ijambo ry’ibanga kandi ukongera ukinjira ukoresheje irishya.',
    success: 'Konti yawe y’ubuyobozi yafunguwe. Ongera winjire kugira ngo ufungure ahakorerwa ubuyobozi.',
    signOut: 'Subira ku kwinjira k’ubuyobozi',
  },
  fr: {
    title: 'Terminer la configuration du compte administrateur',
    intro: 'Commencez par modifier votre mot de passe avec le lien « Mot de passe oublié ». Après vous être reconnecté avec ce nouveau mot de passe, terminez l’activation sécurisée ci-dessous.',
    finish: 'Terminer la configuration administrateur',
    saving: 'Vérification sécurisée…',
    failed: 'La configuration administrateur n’a pas pu être terminée. Utilisez le lien de réinitialisation du mot de passe, puis reconnectez-vous avec le nouveau mot de passe.',
    success: 'Votre compte administrateur est maintenant activé. Reconnectez-vous pour ouvrir l’espace administrateur.',
    signOut: 'Retour à la connexion administrateur',
  },
} as const;

export function AdminPasswordSetupPage() {
  const { language } = useLanguage();
  const { signOut } = useAuth();
  const { navigate } = useRouter();
  const t = copy[language];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);

  const submit = async () => {
    setError('');
    const client = getBackendClient();
    if (!client) { setError(t.failed); return; }
    setBusy(true);
    // The password itself is changed through Neon Auth's single-use recovery
    // link. This RPC only verifies that change and activates the existing
    // allowlisted membership; it never receives or changes a password.
    const { data, error: invokeError } = await client.functions.invoke('complete-admin-password-setup', {
      body: {},
    });
    setBusy(false);
    if (invokeError || data?.success !== true) { setError(t.failed); return; }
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
          <div className="space-y-4">
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button type="button" onClick={()=>void submit()} disabled={busy} className="h-11 w-full rounded-md bg-brand px-5 text-sm font-semibold text-white disabled:opacity-50">{busy ? t.saving : t.finish}</button>
          </div>
        )}
      </section>
    </main>
  );
}
