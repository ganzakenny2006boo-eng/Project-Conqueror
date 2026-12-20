import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BackendNotice } from '../components/BackendNotice';
import { BrandEmblem } from '../components/BrandMark';
import { EmptyState } from '../components/EmptyState';
import { appointmentStatusTone, ErrorBanner, StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  fetchAccountNotifications,
  fetchProviderAppointments,
  fetchProviderReferralDetails,
  fetchProviderServices,
  fetchProviderStaffMembers,
  rpcRespondToAppointment,
  rpcScheduleAppointment,
  rpcSaveProviderService,
  sendProviderStaffInvitation,
  fetchProviderOrgStaffInvitations,
  cancelProviderStaffInvitation,
  markOwnNotificationRead,
  type SafeServiceError,
} from '../services/supabaseService';
import { getNotificationCopy, formatServiceError } from '../translations';
import type {
  AccountNotificationRow,
  AppointmentTicketRow,
  OrganizationMemberRow,
  OrganizationResponse,
  ProviderReferralDetails,
  ServiceRow,
  ProviderStaffInvitationRow,
} from '../types/database';

const serviceCopy = {
  en: { intro:'Manage the services your organisation offers. Public visibility still requires separate provider verification.', add:'Add a service', edit:'Edit', name:'Service name', description:'Description', category:'Support category', location:'Service location', active:'Visible when your organisation is publicly verified', save:'Save service', cancel:'Cancel', deactivate:'Deactivate', activate:'Activate', },
  rw: { intro:'Genzura serivisi ikigo cyanyu gitanga. Kugaragara ku rubuga rusange bisaba ko ikigo kibanza kugenzurwa ukwacyo.', add:'Ongeraho serivisi', edit:'Hindura', name:'Izina rya serivisi', description:'Ibisobanuro', category:'Icyiciro cy’ubufasha', location:'Aho serivisi itangirwa', active:'Izagaragara ikigo kimaze kugenzurwa no gushyirwa ku rutonde', save:'Bika serivisi', cancel:'Reka', deactivate:'Hagarika', activate:'Ongera ukore', },
  fr: { intro:'Gérez les services proposés par votre organisation. La visibilité publique nécessite une vérification distincte du prestataire.', add:'Ajouter un service', edit:'Modifier', name:'Nom du service', description:'Description', category:'Catégorie de soutien', location:'Lieu du service', active:'Visible uniquement après vérification publique de votre organisation', save:'Enregistrer le service', cancel:'Annuler', deactivate:'Désactiver', activate:'Activer', },
} as const;

type ProviderTab =
  | 'overview'
  | 'referrals'
  | 'appointments'
  | 'notifications'
  | 'services'
  | 'staff'
  | 'profile';

export function ProviderPortalPage() {
  const { t, language } = useLanguage();
  const { user, activeProviderMembership, providerOrganization } = useAuth();

  const [activeTab, setActiveTab] = useState<ProviderTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appointmentsError, setAppointmentsError] = useState<SafeServiceError | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [markingNotificationId, setMarkingNotificationId] = useState<string | null>(null);

  const [appointments, setAppointments] = useState<AppointmentTicketRow[]>([]);
  const [referralDetails, setReferralDetails] = useState<Record<string, ProviderReferralDetails>>({});
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [serviceDraft, setServiceDraft] = useState<{ id: string | null; name: string; description: string; category: string; location: string; active: boolean }>({ id: null, name: '', description: '', category: '', location: '', active: true });
  const [serviceSaving, setServiceSaving] = useState(false);
  const [staff, setStaff] = useState<OrganizationMemberRow[]>([]);
  const [staffInvitations, setStaffInvitations] = useState<ProviderStaffInvitationRow[]>([]);
  const [staffInviteEmail, setStaffInviteEmail] = useState('');
  const [staffInviteRole, setStaffInviteRole] = useState<'doctor' | 'staff'>('staff');
  const [staffInviteBusy, setStaffInviteBusy] = useState(false);
  const [notifications, setNotifications] = useState<AccountNotificationRow[]>([]);

  // Per-ticket organisation response state (only available to organization_admin)
  const [responseChoice, setResponseChoice] = useState<Record<string, Exclude<OrganizationResponse, 'Pending'>>>({});
  const [responseNotes, setResponseNotes] = useState<Record<string, string>>({});
  const [scheduleDates, setScheduleDates] = useState<Record<string, string>>({});
  const [scheduleLocations, setScheduleLocations] = useState<Record<string, string>>({});
  const [scheduleBusyTicketId, setScheduleBusyTicketId] = useState<string | null>(null);

  const memberRole = activeProviderMembership?.member_role ?? 'staff';
  const isOrgAdmin = memberRole === 'organization_admin';
  const roleDisplay = t.providerPortal.roles[memberRole];

  const loadProviderData = useCallback(async () => {
    if (!user || !activeProviderMembership) return;
    setLoading(true);
    setError(null);
    setAppointmentsError(null);

    const orgId = activeProviderMembership.organization_id;
    const [appRes, srvRes, staffRes, invitesRes, notifRes] = await Promise.all([
      fetchProviderAppointments(orgId),
      fetchProviderServices(orgId),
      isOrgAdmin
        ? fetchProviderStaffMembers(orgId)
        : Promise.resolve({ data: [activeProviderMembership], error: null }),
      isOrgAdmin
        ? fetchProviderOrgStaffInvitations(orgId)
        : Promise.resolve({ data: [], error: null }),
      fetchAccountNotifications(user.id),
    ]);

    if (appRes.error) {
      setAppointmentsError(appRes.error);
    }

    const firstError = srvRes.error || notifRes.error || (isOrgAdmin ? staffRes.error || invitesRes.error : null);
    if (firstError) {
      setError(formatServiceError(firstError, t));
    }

    const detailResults = await Promise.all(
      (appRes.data ?? []).map(async (ticket) => {
        const detail = await fetchProviderReferralDetails(ticket.id);
        return detail.data ? ([ticket.id, detail.data] as const) : null;
      })
    );
    const detailsByTicket: Record<string, ProviderReferralDetails> = {};
    for (const entry of detailResults) {
      if (entry) detailsByTicket[entry[0]] = entry[1];
    }
    setReferralDetails(detailsByTicket);
    setAppointments(appRes.data ?? []);
    setServices(srvRes.data ?? []);
    setStaff(staffRes.data ?? []);
    setStaffInvitations(invitesRes.data ?? []);
    setNotifications(notifRes.data ?? []);
    setLoading(false);
  }, [activeProviderMembership, isOrgAdmin, t, user]);

  useEffect(() => {
    loadProviderData();
  }, [loadProviderData]);

  const handleRespond = async (ticketId: string) => {
    if (!isOrgAdmin) return;
    setError(null);
    setActionMessage(null);
    const chosen = responseChoice[ticketId] ?? 'Approved';
    const notes = responseNotes[ticketId] ?? '';
    const res = await rpcRespondToAppointment(ticketId, chosen, notes);
    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }
    setActionMessage(t.common.successSaved);
    await loadProviderData();
  };

  const handleScheduleAppointment = async (ticketId: string) => {
    if (!isOrgAdmin) return;
    setError(null);
    setActionMessage(null);
    const dateValue = scheduleDates[ticketId] ?? '';
    const locationValue = (scheduleLocations[ticketId] ?? '').trim();
    const proposedDate = new Date(dateValue);
    if (!dateValue || Number.isNaN(proposedDate.getTime()) || proposedDate.getTime() <= Date.now() || !locationValue) {
      setError(t.common.requiredField);
      return;
    }
    setScheduleBusyTicketId(ticketId);
    const result = await rpcScheduleAppointment(ticketId, proposedDate.toISOString(), locationValue);
    setScheduleBusyTicketId(null);
    if (result.error) {
      setError(formatServiceError(result.error, t));
      return;
    }
    setActionMessage(t.common.successSaved);
    await loadProviderData();
  };

  const markNotificationRead = async (id: string) => {
    setMarkingNotificationId(id);
    const result = await markOwnNotificationRead(id, 'account');
    if (result.error) setError(formatServiceError(result.error, t));
    else await loadProviderData();
    setMarkingNotificationId(null);
  };

  const markReadLabel = language === 'fr' ? 'Marquer comme lu' : language === 'rw' ? 'Shyira ko wasomye' : 'Mark as read';

  const staffInviteCopy = {
    en: { email:'Staff email address', role:'Team role', doctor:'Doctor / professional', staff:'Support staff', send:'Send invitation', sending:'Sending…', emailSent:'Invitation email sent. The person must use the link to sign in and accept.', inAppSent:'Invitation added to the existing account. The recipient can review it after signing in.', cancel:'Cancel invitation', pending:'Pending invitations', empty:'No pending invitations.', failed:'The invitation could not be completed.' },
    rw: { email:'Imeli y’umukozi', role:'Inshingano mu itsinda', doctor:'Muganga / inzobere', staff:'Umukozi w’ubufasha', send:'Ohereza ubutumire', sending:'Birimo koherezwa…', emailSent:'Ubutumire bwoherejwe kuri imeli. Uwoherejwe agomba gukoresha umurongo kugira ngo yinjire kandi abyemere.', inAppSent:'Ubutumire bwashyizwe kuri konti isanzwe. Uwoherejwe azabubona namara kwinjira.', cancel:'Hagarika ubutumire', pending:'Ubutumire butegereje', empty:'Nta butumire butegereje.', failed:'Ntibyashobotse kohereza ubutumire.' },
    fr: { email:'Adresse e-mail du membre', role:'Rôle dans l’équipe', doctor:'Médecin / professionnel', staff:'Personnel de soutien', send:'Envoyer l’invitation', sending:'Envoi…', emailSent:'Invitation envoyée par e-mail. La personne doit utiliser le lien pour se connecter et accepter.', inAppSent:'Invitation ajoutée au compte existant. Le destinataire pourra la consulter après connexion.', cancel:'Annuler l’invitation', pending:'Invitations en attente', empty:'Aucune invitation en attente.', failed:'Impossible de finaliser l’invitation.' },
  } as const;
  const staffInviteText = staffInviteCopy[language];

  const handleStaffInvite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isOrgAdmin || !activeProviderMembership || !staffInviteEmail.trim()) return;
    setStaffInviteBusy(true); setError(null); setActionMessage(null);
    const result = await sendProviderStaffInvitation({
      organizationId: activeProviderMembership.organization_id,
      email: staffInviteEmail.trim(),
      memberRole: staffInviteRole,
    });
    setStaffInviteBusy(false);
    if (result.error) { setError(staffInviteText.failed); return; }
    setStaffInviteEmail('');
    setActionMessage(result.data?.delivery === 'email' ? staffInviteText.emailSent : staffInviteText.inAppSent);
    await loadProviderData();
  };

  const cancelStaffInvite = async (id: string) => {
    if (!isOrgAdmin) return;
    const result = await cancelProviderStaffInvitation(id);
    if (result.error) { setError(staffInviteText.failed); return; }
    await loadProviderData();
  };

  const handleServiceSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeProviderMembership || !isOrgAdmin) return;
    if (serviceDraft.name.trim().length < 2) { setError(t.common.requiredField); return; }
    setError(null); setActionMessage(null); setServiceSaving(true);
    const result = await rpcSaveProviderService({
      organizationId: activeProviderMembership.organization_id,
      serviceId: serviceDraft.id,
      name: serviceDraft.name.trim(),
      description: serviceDraft.description.trim(),
      category: serviceDraft.category.trim(),
      location: serviceDraft.location.trim(),
      active: serviceDraft.active,
    });
    setServiceSaving(false);
    if (result.error) { setError(formatServiceError(result.error, t)); return; }
    setServiceDraft({ id: null, name: '', description: '', category: '', location: '', active: true });
    setActionMessage(t.common.successSaved);
    await loadProviderData();
  };

  const editService = (service?: ServiceRow) => setServiceDraft(service ? {
    id: service.id, name: service.name, description: service.description ?? '',
    category: service.category ?? '', location: service.location ?? '', active: service.active,
  } : { id: null, name: '', description: '', category: '', location: '', active: true });

  const toggleService = async (service: ServiceRow) => {
    if (!activeProviderMembership || !isOrgAdmin) return;
    setError(null); setActionMessage(null);
    const result = await rpcSaveProviderService({
      organizationId: activeProviderMembership.organization_id, serviceId: service.id,
      name: service.name, description: service.description ?? '', category: service.category ?? '',
      location: service.location ?? '', active: !service.active,
    });
    if (result.error) { setError(formatServiceError(result.error, t)); return; }
    setActionMessage(t.common.successSaved);
    await loadProviderData();
  };

  const pendingReferrals = appointments.filter((ticket) => ticket.status === 'Sent to organization' && ticket.organization_response === 'Pending').length;
  const unreadNotifications = notifications.filter((notification) => !notification.read_at).length;

  const navItems: { id: ProviderTab; label: string }[] = [
    { id: 'overview', label: t.providerPortal.nav.overview },
    { id: 'referrals', label: t.providerPortal.nav.referrals },
    { id: 'appointments', label: t.providerPortal.nav.appointments },
    { id: 'notifications', label: t.providerPortal.nav.notifications },
    { id: 'services', label: t.providerPortal.nav.services },
    { id: 'staff', label: t.providerPortal.nav.staff },
    { id: 'profile', label: t.providerPortal.nav.profile },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-8 rounded-xl border border-brand/20 bg-brand-pale p-6 space-y-2">
        <div className="flex items-center gap-2.5">
          <BrandEmblem className="h-6 w-6 shrink-0" />
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            {t.providerPortal.title}
          </p>
        </div>
        <h1 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
          {providerOrganization?.name ?? t.providerPortal.title}
        </h1>
        <p className="text-xs text-ink-muted">
          {t.providerPortal.roleLabel}: <span className="font-medium text-ink">{roleDisplay}</span>
          {' · '}
          {t.providerPortal.unifiedNotice}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="h-fit rounded-xl border border-border bg-card p-3 lg:sticky lg:top-6">
          <nav aria-label={t.providerPortal.title} className="flex flex-col gap-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setError(null);
                  setActionMessage(null);
                }}
                className={`rounded-md px-3.5 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  activeTab === item.id
                    ? 'bg-brand text-white'
                    : 'border border-border bg-card text-ink-muted hover:text-ink lg:border-transparent lg:bg-transparent lg:hover:bg-card'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 space-y-6">
          {!isOrgAdmin && (
            <BackendNotice title={t.providerPortal.roleLabel} body={t.providerPortal.limitedRoleNotice} />
          )}

          {error && <ErrorBanner message={`${t.common.errorPrefix} ${error}`} />}
          {actionMessage && (
            <div className="rounded-lg border border-border bg-brand-pale px-4 py-3 text-sm text-ink">
              {actionMessage}
            </div>
          )}

          {loading ? (
            <div className="rounded-lg border border-border bg-card p-8 text-sm text-ink-muted">
              {t.common.loading}
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <button type="button" onClick={() => setActiveTab('referrals')} className="border border-border bg-card p-4 text-left transition-colors hover:border-brand">
                      <p className="text-xs text-ink-muted">{t.providerPortal.nav.referrals}</p>
                      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">{appointments.length}</p>
                      <p className="mt-1 text-[11px] text-ink-muted">{t.providerPortal.nav.referrals}</p>
                    </button>
                    <button type="button" onClick={() => setActiveTab('referrals')} className="border border-border bg-card p-4 text-left transition-colors hover:border-brand">
                      <p className="text-xs text-ink-muted">{t.providerPortal.respondForm.responseLabel}</p>
                      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">{pendingReferrals}</p>
                      <p className="mt-1 text-[11px] text-ink-muted">{t.providerPortal.nav.referrals}</p>
                    </button>
                    <button type="button" onClick={() => setActiveTab('services')} className="border border-border bg-card p-4 text-left transition-colors hover:border-brand">
                      <p className="text-xs text-ink-muted">{t.providerPortal.nav.services}</p>
                      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">{services.filter((service) => service.active).length}</p>
                      <p className="mt-1 text-[11px] text-ink-muted">{t.providerPortal.nav.services}</p>
                    </button>
                    <button type="button" onClick={() => setActiveTab('notifications')} className="border border-border bg-card p-4 text-left transition-colors hover:border-brand">
                      <p className="text-xs text-ink-muted">{t.providerPortal.nav.notifications}</p>
                      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">{unreadNotifications}</p>
                      <p className="mt-1 text-[11px] text-ink-muted">{t.citizenDashboard.notifications.unreadLabel}</p>
                    </button>
                  </div>

                  <BackendNotice
                    title={t.providerPortal.overviewNoticeTitle}
                    body={t.providerPortal.unifiedNotice}
                  />
                </div>
              )}

              {(activeTab === 'referrals' || activeTab === 'appointments') && (
                <div className="space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    {activeTab === 'referrals'
                      ? t.providerPortal.nav.referrals
                      : t.providerPortal.nav.appointments}
                  </h2>

                  {appointmentsError && (
                    <BackendNotice
                      title={t.common.unavailableFeature}
                      body={t.providerPortal.appointmentsPermissionNotice}
                    />
                  )}

                  {appointments.length === 0 ? (
                    <EmptyState
                      title={t.providerPortal.emptyReferrals}
                      description={t.providerPortal.unifiedNotice}
                    />
                  ) : (
                    <div className="space-y-4">
                      {appointments.map((ticket) => (
                        <article key={ticket.id} className="rounded-lg border border-border bg-card p-6 space-y-5">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                            <span className="font-mono text-sm font-semibold text-ink">
                              {ticket.ticket_code}
                            </span>
                            <StatusText
                              label={t.statuses.appointment[ticket.status] ?? ticket.status}
                              tone={appointmentStatusTone(ticket.status)}
                            />
                          </div>

                          {referralDetails[ticket.id] && (
                            <section className="space-y-3 rounded-md bg-surface p-4">
                              <h3 className="text-sm font-semibold text-ink">
                                {t.providerPortal.referralDetails.title}
                              </h3>
                              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                                <div>
                                  <dt className="text-xs text-ink-muted">{t.providerPortal.referralDetails.citizenNameLabel}</dt>
                                  <dd className="text-ink">{referralDetails[ticket.id].citizen_full_name}</dd>
                                </div>
                                <div>
                                  <dt className="text-xs text-ink-muted">{t.providerPortal.referralDetails.districtLabel}</dt>
                                  <dd className="text-ink">{referralDetails[ticket.id].citizen_district || '—'}</dd>
                                </div>
                                <div>
                                  <dt className="text-xs text-ink-muted">{t.providerPortal.referralDetails.requestReferenceLabel}</dt>
                                  <dd className="font-mono text-ink">{referralDetails[ticket.id].request_reference}</dd>
                                </div>
                                <div>
                                  <dt className="text-xs text-ink-muted">{t.providerPortal.referralDetails.serviceLabel}</dt>
                                  <dd className="text-ink">{referralDetails[ticket.id].service_name || '—'}</dd>
                                </div>
                                <div className="sm:col-span-2">
                                  <dt className="text-xs text-ink-muted">{t.providerPortal.referralDetails.requestDescriptionLabel}</dt>
                                  <dd className="whitespace-pre-wrap text-ink">{referralDetails[ticket.id].request_description}</dd>
                                </div>
                                {(referralDetails[ticket.id].preferred_appointment_date || referralDetails[ticket.id].preferred_appointment_time || referralDetails[ticket.id].preferred_consultation_mode || referralDetails[ticket.id].preferred_location || referralDetails[ticket.id].affordability_note) && (
                                  <>
                                    {referralDetails[ticket.id].preferred_appointment_date && (
                                      <div>
                                        <dt className="text-xs text-ink-muted">{t.citizenDashboard.requests.preferredDateLabel}</dt>
                                        <dd className="text-ink">{referralDetails[ticket.id].preferred_appointment_date}</dd>
                                      </div>
                                    )}
                                    {referralDetails[ticket.id].preferred_appointment_time && (
                                      <div>
                                        <dt className="text-xs text-ink-muted">{t.citizenDashboard.requests.preferredTimeLabel}</dt>
                                        <dd className="text-ink">{referralDetails[ticket.id].preferred_appointment_time}</dd>
                                      </div>
                                    )}
                                    {referralDetails[ticket.id].preferred_consultation_mode && (
                                      <div>
                                        <dt className="text-xs text-ink-muted">{t.citizenDashboard.requests.consultationModeLabel}</dt>
                                        <dd className="text-ink">
                                          {referralDetails[ticket.id].preferred_consultation_mode === 'in_person'
                                            ? t.citizenDashboard.requests.consultationModeOptions.inPerson
                                            : referralDetails[ticket.id].preferred_consultation_mode === 'online'
                                              ? t.citizenDashboard.requests.consultationModeOptions.online
                                              : t.citizenDashboard.requests.consultationModeOptions.either}
                                        </dd>
                                      </div>
                                    )}
                                    {referralDetails[ticket.id].preferred_location && (
                                      <div>
                                        <dt className="text-xs text-ink-muted">{t.citizenDashboard.requests.preferredLocationLabel}</dt>
                                        <dd className="text-ink">{referralDetails[ticket.id].preferred_location}</dd>
                                      </div>
                                    )}
                                    {referralDetails[ticket.id].affordability_note && (
                                      <div className="sm:col-span-2">
                                        <dt className="text-xs text-ink-muted">{t.citizenDashboard.requests.affordabilityLabel}</dt>
                                        <dd className="text-ink">{referralDetails[ticket.id].affordability_note}</dd>
                                      </div>
                                    )}
                                  </>
                                )}
                              </dl>
                            </section>
                          )}

                          <dl className="grid gap-3 text-xs sm:grid-cols-3 text-ink-muted">
                            <div>
                              <dt>{t.citizenDashboard.appointments.priceLabel}</dt>
                              <dd className="mt-0.5 font-mono text-sm text-ink tabular-nums">
                                {ticket.agreed_price !== null
                                  ? `${ticket.agreed_price.toLocaleString()} ${ticket.currency || t.common.rwfDefault}`
                                  : t.common.dateUnknown}
                              </dd>
                            </div>
                            <div>
                              <dt>{t.citizenDashboard.appointments.priceDecisionLabel}</dt>
                              <dd className="mt-0.5 text-sm text-ink">
                                {t.statuses.priceDecision[ticket.price_decision] ?? ticket.price_decision}
                              </dd>
                            </div>
                            <div>
                              <dt>{t.citizenDashboard.appointments.locationLabel}</dt>
                              <dd className="mt-0.5 text-sm text-ink">
                                {ticket.appointment_location || t.common.dateUnknown}
                              </dd>
                            </div>
                          </dl>

                          {/* Respond to referral (strictly limited to organization_admin) */}
                          {isOrgAdmin && ticket.status === 'Sent to organization' && ticket.organization_response === 'Pending' ? (
                            <div className="border-t border-border pt-4 max-w-md space-y-2">
                              <label className="block text-xs font-medium text-ink">
                                {t.providerPortal.respondForm.responseLabel}
                              </label>
                              <select
                                value={responseChoice[ticket.id] ?? 'Approved'}
                                onChange={(e) =>
                                  setResponseChoice((prev) => ({
                                    ...prev,
                                    [ticket.id]: e.target.value as Exclude<OrganizationResponse, 'Pending'>,
                                  }))
                                }
                                className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                              >
                                <option value="Approved">{t.statuses.organizationResponse.Approved}</option>
                                <option value="Rejected">{t.statuses.organizationResponse.Rejected}</option>
                                <option value="Reschedule requested">
                                  {t.statuses.organizationResponse['Reschedule requested']}
                                </option>
                              </select>
                              <input
                                type="text"
                                placeholder={t.providerPortal.respondForm.notesLabel}
                                value={responseNotes[ticket.id] ?? ''}
                                onChange={(e) =>
                                  setResponseNotes((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                                }
                                className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                              />
                              <button
                                type="button"
                                onClick={() => handleRespond(ticket.id)}
                                className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover"
                              >
                                {t.providerPortal.respondForm.submitResponse}
                              </button>
                            </div>
                          ) : !isOrgAdmin ? (
                            <p className="border-t border-border pt-3 text-xs leading-relaxed text-ink-muted">
                              {t.providerPortal.limitedRoleReadOnlyNotice}
                            </p>
                          ) : null}

                          {isOrgAdmin && ticket.status === 'Awaiting appointment confirmation' && ticket.price_decision === 'Accepted' && ticket.organization_response === 'Approved' && (
                            <section className="space-y-3 border-t border-border pt-4" aria-label={t.providerPortal.scheduleForm.title}>
                              <div>
                                <h3 className="text-sm font-semibold text-ink">{t.providerPortal.scheduleForm.title}</h3>
                                {ticket.proposed_appointment_at && (
                                  <p className="mt-1 text-xs text-ink-muted">
                                    {t.providerPortal.scheduleForm.currentProposal}: {new Date(ticket.proposed_appointment_at).toLocaleString(language)} · {ticket.appointment_location}
                                  </p>
                                )}
                                <p className="mt-1 text-xs text-ink-muted">{t.providerPortal.scheduleForm.awaitingAdmin}</p>
                              </div>
                              <div className="grid gap-3 sm:grid-cols-2">
                                <label className="block space-y-1 text-xs font-medium text-ink">
                                  <span>{t.providerPortal.scheduleForm.dateLabel}</span>
                                  <input
                                    type="datetime-local"
                                    required
                                    value={scheduleDates[ticket.id] ?? ''}
                                    onChange={(e) => setScheduleDates((prev) => ({ ...prev, [ticket.id]: e.target.value }))}
                                    className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                                  />
                                </label>
                                <label className="block space-y-1 text-xs font-medium text-ink">
                                  <span>{t.providerPortal.scheduleForm.locationLabel}</span>
                                  <input
                                    type="text"
                                    required
                                    maxLength={500}
                                    value={scheduleLocations[ticket.id] ?? ''}
                                    onChange={(e) => setScheduleLocations((prev) => ({ ...prev, [ticket.id]: e.target.value }))}
                                    className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                                  />
                                </label>
                              </div>
                              <button
                                type="button"
                                disabled={scheduleBusyTicketId === ticket.id}
                                onClick={() => void handleScheduleAppointment(ticket.id)}
                                className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                              >
                                {scheduleBusyTicketId === ticket.id ? t.common.loading : ticket.proposed_appointment_at ? t.providerPortal.scheduleForm.update : t.providerPortal.scheduleForm.submit}
                              </button>
                            </section>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'notifications' && (
                <div className="space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    {t.providerPortal.nav.notifications}
                  </h2>
                  {notifications.length === 0 ? (
                    <EmptyState
                      title={t.providerPortal.emptyNotifications}
                      description={t.providerPortal.unifiedNotice}
                    />
                  ) : (
                    <div className="space-y-3">
                      {notifications.map((n) => {
                        const copy = getNotificationCopy(n.notification_type, n.title, n.message, t);
                        return (
                        <article key={n.id} className="rounded-lg border border-border bg-card p-5 space-y-1.5">
                          <div className="flex justify-between text-xs text-ink-muted">
                            <span>
                              {n.channel || t.citizenDashboard.notifications.accountChannel}
                              {' · '}
                              {n.read_at
                                ? t.citizenDashboard.notifications.readLabel
                                : t.citizenDashboard.notifications.unreadLabel}
                            </span>
                            <span className="tabular-nums">{new Date(n.created_at).toLocaleString()}</span>
                          </div>
                          <h3 className="font-serif text-base font-semibold text-ink">{copy.title}</h3>
                          <p className="text-sm text-ink-muted">{copy.message}</p>
                          {!n.read_at && <button type="button" disabled={markingNotificationId===n.id} onClick={()=>void markNotificationRead(n.id)} className="mt-2 text-xs font-semibold text-brand underline disabled:opacity-50">{markReadLabel}</button>}
                        </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'services' && (
                <div className="space-y-4">
                  <div><h2 className="font-serif text-xl font-semibold text-ink">{t.providerPortal.nav.services}</h2><p className="mt-1 text-sm text-ink-muted">{serviceCopy[language].intro}</p></div>
                  {isOrgAdmin && <form onSubmit={handleServiceSave} className="space-y-3 rounded-lg border border-border bg-card p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-serif text-lg font-semibold text-ink">{serviceDraft.id ? serviceCopy[language].edit : serviceCopy[language].add}</h3>{serviceDraft.id && <button type="button" onClick={() => editService()} className="text-xs text-brand underline">{serviceCopy[language].cancel}</button>}</div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-xs text-ink-muted">{serviceCopy[language].name}<input required minLength={2} maxLength={160} value={serviceDraft.name} onChange={e=>setServiceDraft(v=>({...v,name:e.target.value}))} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"/></label>
                      <label className="text-xs text-ink-muted">{serviceCopy[language].category}<input maxLength={120} value={serviceDraft.category} onChange={e=>setServiceDraft(v=>({...v,category:e.target.value}))} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"/></label>
                      <label className="text-xs text-ink-muted sm:col-span-2">{serviceCopy[language].description}<textarea rows={3} maxLength={2000} value={serviceDraft.description} onChange={e=>setServiceDraft(v=>({...v,description:e.target.value}))} className="mt-1 w-full rounded-md border border-border bg-surface p-3 text-sm text-ink"/></label>
                      <label className="text-xs text-ink-muted sm:col-span-2">{serviceCopy[language].location}<input maxLength={300} value={serviceDraft.location} onChange={e=>setServiceDraft(v=>({...v,location:e.target.value}))} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"/></label>
                    </div>
                    <label className="flex items-start gap-2 text-xs text-ink-muted"><input type="checkbox" checked={serviceDraft.active} onChange={e=>setServiceDraft(v=>({...v,active:e.target.checked}))} className="mt-0.5"/><span>{serviceCopy[language].active}</span></label>
                    <button disabled={serviceSaving} className="h-10 rounded-md bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">{serviceSaving ? t.common.loading : serviceCopy[language].save}</button>
                  </form>}
                  {services.length === 0 ? <EmptyState title={t.providerPortal.emptyServices} description={t.servicesPage.noFeesNotice}/> : (
                    <div className="grid gap-4 md:grid-cols-2">
                      {services.map((s) => <article key={s.id} className="rounded-lg border border-border bg-card p-5 space-y-2">
                        <div className="flex items-center justify-between text-xs text-ink-muted"><span>{s.category || t.servicesPage.categoryLabel}</span><StatusText label={s.active ? t.common.activeLabel : t.common.inactiveLabel} tone={s.active ? 'success' : 'neutral'}/></div>
                        <h3 className="font-serif text-lg font-semibold text-ink">{s.name}</h3>
                        {s.description && <p className="text-sm text-ink-muted">{s.description}</p>}
                        {s.location && <p className="text-xs text-ink-muted">{s.location}</p>}
                        {isOrgAdmin && <div className="flex gap-3 border-t border-border pt-3"><button type="button" onClick={()=>editService(s)} className="text-xs font-semibold text-brand underline">{serviceCopy[language].edit}</button><button type="button" onClick={()=>void toggleService(s)} className="text-xs font-semibold text-ink-muted underline">{s.active ? serviceCopy[language].deactivate : serviceCopy[language].activate}</button></div>}
                      </article>)}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'staff' && (
                <div className="space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    {t.providerPortal.nav.staff}
                  </h2>
                  {!isOrgAdmin ? (
                    <BackendNotice
                      title={t.providerPortal.roleLabel}
                      body={t.providerPortal.staffAdminOnlyNotice}
                    />
                  ) : (
                    <>
                      <BackendNotice
                        title={t.providerPortal.nav.staff}
                        body={t.providerPortal.staffInviteNotice}
                      />
                      <form onSubmit={handleStaffInvite} className="grid gap-3 rounded-lg border border-border bg-card p-5 sm:grid-cols-[1fr_190px_auto] sm:items-end">
                        <label className="space-y-1 text-xs text-ink-muted"><span>{staffInviteText.email}</span><input type="email" required maxLength={254} value={staffInviteEmail} onChange={e=>setStaffInviteEmail(e.target.value)} className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"/></label>
                        <label className="space-y-1 text-xs text-ink-muted"><span>{staffInviteText.role}</span><select value={staffInviteRole} onChange={e=>setStaffInviteRole(e.target.value as 'doctor'|'staff')} className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"><option value="staff">{staffInviteText.staff}</option><option value="doctor">{staffInviteText.doctor}</option></select></label>
                        <button type="submit" disabled={staffInviteBusy} className="h-10 rounded-md bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">{staffInviteBusy ? staffInviteText.sending : staffInviteText.send}</button>
                      </form>
                      <div className="space-y-3">
                        <h3 className="text-sm font-semibold text-ink">{staffInviteText.pending}</h3>
                        {staffInvitations.length === 0 ? <p className="text-xs text-ink-muted">{staffInviteText.empty}</p> : <div className="divide-y divide-border rounded-lg border border-border bg-card">{staffInvitations.map(invite=><div key={invite.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm"><div><p className="font-medium text-ink">{invite.email}</p><p className="text-xs text-ink-muted">{invite.member_role === 'doctor' ? staffInviteText.doctor : staffInviteText.staff} · {new Date(invite.expires_at).toLocaleDateString(language)}</p></div><button type="button" onClick={()=>void cancelStaffInvite(invite.id)} className="text-xs font-semibold text-red-700 underline">{staffInviteText.cancel}</button></div>)}</div>}
                      </div>
                      {staff.length > 0 && (
                        <div className="divide-y divide-border rounded-lg border border-border bg-card">
                          {staff.map((m) => (
                            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                              <span className="font-mono text-xs text-ink">{m.user_id}</span>
                              <span className="text-ink-muted">
                                {t.providerPortal.roles[m.member_role]} ·{' '}
                                {m.active ? t.common.activeLabel : t.common.inactiveLabel}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {activeTab === 'profile' && (
                <div className="rounded-lg border border-border bg-card p-6 space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    {t.providerPortal.nav.profile}
                  </h2>
                  {providerOrganization ? (
                    <dl className="grid gap-4 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-xs text-ink-muted">{t.applyProvider.fields.organizationName}</dt>
                        <dd className="font-medium text-ink">{providerOrganization.name}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-muted">{t.applyProvider.fields.providerType}</dt>
                        <dd className="text-ink">{providerOrganization.provider_type || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-muted">{t.providersPage.contactEmail}</dt>
                        <dd className="text-ink">{providerOrganization.email || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-muted">{t.providersPage.contactPhone}</dt>
                        <dd className="tabular-nums text-ink">{providerOrganization.phone || '—'}</dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-ink-muted">{t.providersPage.address}</dt>
                        <dd className="text-ink">{providerOrganization.address || '—'}</dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-ink-muted">{t.applyProvider.fields.description}</dt>
                        <dd className="text-ink-muted">{providerOrganization.description || '—'}</dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="text-sm text-ink-muted">{t.common.noData}</p>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
