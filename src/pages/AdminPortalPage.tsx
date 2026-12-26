import { useCallback, useEffect, useState } from 'react';
import { BackendNotice } from '../components/BackendNotice';
import { BrandEmblem } from '../components/BrandMark';
import { appointmentStatusTone, ErrorBanner, StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getSupabaseClient } from '../lib/supabaseClient';
import { Link } from '../routes/RouterContext';
import {
  fetchAdminAppointmentTickets,
  fetchAdminAuditLogs,
  fetchAdminOrganizations,
  fetchAdminRequests,
  fetchAdminServices,
  fetchVerifiedProviders,
  fetchActivePublicServices,
  fetchAccountNotifications,
  rpcConfirmAppointment,
  rpcCreateAppointmentTicket,
  rpcReopenRescheduledReferral,
  rpcProposeAppointmentPrice,
  markOwnNotificationRead,
  type SafeServiceError,
} from '../services/supabaseService';
import { getNotificationCopy, formatServiceError } from '../translations';
import type {
  AccountNotificationRow,
  AppointmentTicketRow,
  AuditLogRow,
  OrganizationRow,
  PublicServiceWithProvider,
  RequestRow,
  ServiceRow,
} from '../types/database';

type AdminTab = 'overview' | 'providers' | 'services' | 'requests' | 'appointments' | 'audit' | 'notifications';

export function AdminPortalPage() {
  const { t, language } = useLanguage();
  const { adminRole, user } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appointmentsError, setAppointmentsError] = useState<SafeServiceError | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [markingNotificationId, setMarkingNotificationId] = useState<string | null>(null);
  const [invitingAdmin, setInvitingAdmin] = useState(false);
  const [adminInviteMessage, setAdminInviteMessage] = useState<string | null>(null);
  const [adminInviteError, setAdminInviteError] = useState<string | null>(null);

  const [organizations, setOrganizations] = useState<OrganizationRow[]>([]);
  const [verifiedProviders, setVerifiedProviders] = useState<OrganizationRow[]>([]);
  const [publicServices, setPublicServices] = useState<PublicServiceWithProvider[]>([]);
  const [notifications, setNotifications] = useState<AccountNotificationRow[]>([]);
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [appointments, setAppointments] = useState<AppointmentTicketRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [auditError, setAuditError] = useState<SafeServiceError | null>(null);

  // Super Admin appointment controls state
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>({});
  const [requestProviderSelections, setRequestProviderSelections] = useState<Record<string, string>>({});
  const [creatingReferralFor, setCreatingReferralFor] = useState<string | null>(null);

  const isSuperAdmin = adminRole === 'super_admin';
  const canManageReferralWorkflow = adminRole === 'super_admin' || adminRole === 'coordinator' || adminRole === 'support_officer';
  const isAuditor = adminRole === 'auditor';

  const loadAdminData = useCallback(async () => {
    if (!adminRole) return;
    setLoading(true);
    setError(null);
    setAppointmentsError(null);
    setAuditError(null);

    const canReadOversightData = isSuperAdmin || isAuditor;
    const [orgRes, srvRes, reqRes, appRes, verifiedRes, publicServiceRes, notificationRes] = await Promise.all([
      canReadOversightData
        ? fetchAdminOrganizations()
        : Promise.resolve({ data: [], error: null }),
      canReadOversightData
        ? fetchAdminServices()
        : Promise.resolve({ data: [], error: null }),
      fetchAdminRequests(),
      fetchAdminAppointmentTickets(),
      fetchVerifiedProviders(),
      fetchActivePublicServices(),
      user ? fetchAccountNotifications(user.id) : Promise.resolve({ data: [], error: null }),
    ]);

    if (appRes.error) {
      setAppointmentsError(appRes.error);
    }

    const firstError = orgRes.error || srvRes.error || reqRes.error || appRes.error || verifiedRes.error || publicServiceRes.error || notificationRes.error;
    if (firstError) setError(formatServiceError(firstError, t));

    setOrganizations(orgRes.data ?? []);
    setVerifiedProviders(verifiedRes.data ?? []);
    setPublicServices(publicServiceRes.data ?? []);
    setNotifications(notificationRes.data ?? []);
    setServices(srvRes.data ?? []);
    setRequests(reqRes.data ?? []);
    setAppointments(appRes.data ?? []);

    if (adminRole === 'super_admin' || adminRole === 'auditor') {
      const logRes = await fetchAdminAuditLogs();
      if (logRes.error) setAuditError(logRes.error);
      setAuditLogs(logRes.data ?? []);
    }

    setLoading(false);
  }, [adminRole, isSuperAdmin, isAuditor, t, user]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const inviteTargetEmail = user?.email?.toLowerCase() === 'ganzakenny2006boo@gmail.com'
    ? 'lobbyq42@gmail.com'
    : user?.email?.toLowerCase() === 'lobbyq42@gmail.com'
      ? 'ganzakenny2006boo@gmail.com'
      : null;
  const inviteCopy = {
    en: { title:'Authorised administrator access', description:'Only the two approved email addresses can hold administrator access. Send a secure invitation to the other address.', action:'Send administrator invitation', busy:'Sending invitation…', success:'Invitation sent. The recipient must use the email link to set up their account.', failed:'The invitation could not be sent. Check the invitation settings or whether the account already exists.' },
    rw: { title:'Uburenganzira bw’abayobozi bemerewe', description:'Aderesi ebyiri za imeyili zemejwe gusa ni zo zemerewe kugira uburenganzira bw’ubuyobozi. Ohereza ubutumire bwizewe kuri indi aderesi ya imeyili.', action:'Ohereza ubutumire bw’umuyobozi', busy:'Ubutumire burimo koherezwa…', success:'Ubutumire bwoherejwe. Uwoherejwe agomba gukoresha umurongo wo muri imeli kugira ngo afungure konti.', failed:'Ubutumire ntibwashoboye koherezwa. Reba igenamiterere ry’ubutumire cyangwa niba konti isanzwe ihari.' },
    fr: { title:'Accès administrateur autorisé', description:'Seules les deux adresses e-mail approuvées peuvent disposer d’un accès administrateur. Envoyez une invitation sécurisée à l’autre adresse.', action:'Envoyer une invitation administrateur', busy:'Envoi de l’invitation…', success:'Invitation envoyée. Le destinataire doit utiliser le lien reçu par e-mail pour configurer son compte.', failed:'L’invitation n’a pas pu être envoyée. Vérifiez les paramètres d’invitation ou si le compte existe déjà.' },
  } as const;
  const inviteText = inviteCopy[language];

  const sendAdminInvite = async () => {
    if (!inviteTargetEmail || adminRole !== 'super_admin' || invitingAdmin) return;
    const client = getSupabaseClient();
    if (!client) { setAdminInviteError(inviteText.failed); return; }
    setInvitingAdmin(true); setAdminInviteError(null); setAdminInviteMessage(null);
    const { data, error: inviteError } = await client.functions.invoke('invite-allowlisted-admin', {
      body: { email: inviteTargetEmail },
    });
    setInvitingAdmin(false);
    if (inviteError || data?.success !== true) setAdminInviteError(inviteText.failed);
    else setAdminInviteMessage(inviteText.success);
  };

  const markNotificationRead = async (id: string) => {
    setMarkingNotificationId(id);
    const result = await markOwnNotificationRead(id, 'account');
    if (result.error) setError(formatServiceError(result.error, t));
    else await loadAdminData();
    setMarkingNotificationId(null);
  };

  const markReadLabel = language === 'fr' ? 'Marquer comme lu' : language === 'rw' ? 'Shyira ko wasomye' : 'Mark as read';

  const handleProposePrice = async (ticketId: string) => {
    if (!isSuperAdmin) return;
    setError(null);
    setActionMessage(null);
    const raw = Number(priceInputs[ticketId] ?? '');
    if (priceInputs[ticketId] === undefined || priceInputs[ticketId] === '' || Number.isNaN(raw) || raw < 0) {
      setError(t.common.requiredField);
      return;
    }
    const res = await rpcProposeAppointmentPrice(ticketId, raw, 'RWF');
    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }
    setActionMessage(t.common.successSaved);
    await loadAdminData();
  };

  const handleReopenRescheduledReferral = async (ticketId: string) => {
    if (!canManageReferralWorkflow) return;
    setError(null);
    setActionMessage(null);
    const res = await rpcReopenRescheduledReferral(ticketId);
    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }
    setActionMessage(t.common.successSaved);
    await loadAdminData();
  };

  const handleConfirmAppointment = async (ticketId: string) => {
    if (!isSuperAdmin) return;
    setError(null);
    setActionMessage(null);
    const ticket = appointments.find((item) => item.id === ticketId);
    if (!ticket?.proposed_appointment_at || !ticket.appointment_location) {
      setError(t.adminPortal.appointmentActions.awaitingProviderSchedule);
      return;
    }
    const res = await rpcConfirmAppointment(ticketId, ticket.proposed_appointment_at, ticket.appointment_location);
    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }
    setActionMessage(t.common.successSaved);
    await loadAdminData();
  };

  const handleCreateReferral = async (requestId: string) => {
    if (!canManageReferralWorkflow || creatingReferralFor) return;
    const organizationId = requestProviderSelections[requestId];
    if (!organizationId) {
      setError(language === 'rw' ? 'Banza uhitemo ikigo cyemewe.' : language === 'fr' ? 'Veuillez d’abord choisir un prestataire vérifié.' : 'Please select a verified Support Provider first.');
      return;
    }
    setError(null);
    setActionMessage(null);
    setCreatingReferralFor(requestId);
    const result = await rpcCreateAppointmentTicket(requestId, organizationId);
    setCreatingReferralFor(null);
    if (result.error || !result.data?.[0]?.ticket_id) {
      setError(result.error ? formatServiceError(result.error, t) : t.common.errorPrefix);
      return;
    }
    setActionMessage(language === 'rw'
      ? 'Ubusabe bwoherejwe gutegurwa. Umuturage agomba kubanza gutanga uburenganzira mbere y’uko ikigo kibubona.'
      : language === 'fr'
        ? 'La demande de référence est préparée. Le citoyen doit donner son consentement avant que le prestataire ne reçoive la demande.'
        : 'Referral prepared. The citizen must give consent before the provider receives the request.');
    await loadAdminData();
  };

  if (!adminRole) return null;

  const canSeeProvidersAndServices = adminRole === 'super_admin' || adminRole === 'auditor';
  const canSeeAudit = adminRole === 'super_admin' || adminRole === 'auditor';

  const navItems: { id: AdminTab; label: string; visible: boolean }[] = [
    { id: 'overview', label: t.adminPortal.nav.overview, visible: true },
    { id: 'providers', label: t.adminPortal.nav.providers, visible: canSeeProvidersAndServices },
    { id: 'services', label: t.adminPortal.nav.services, visible: canSeeProvidersAndServices },
    { id: 'requests', label: t.adminPortal.nav.requests, visible: true },
    { id: 'appointments', label: t.adminPortal.nav.appointments, visible: true },
    { id: 'audit', label: t.adminPortal.nav.audit, visible: canSeeAudit },
    { id: 'notifications', label: t.adminPortal.nav.notifications, visible: true },
  ];

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-7 border-b-2 border-brand bg-surface px-5 py-5 space-y-2">
        <div className="flex items-center gap-2.5">
          <BrandEmblem className="h-6 w-6 shrink-0" />
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">{t.adminPortal.title}</p>
        </div>
        <h1 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
          {t.adminPortal.roles[adminRole]}
        </h1>
        <p className="text-xs text-ink-muted">
          {t.adminPortal.roleLabel}: <span className="font-medium text-ink">{t.adminPortal.roles[adminRole]}</span>
        </p>
        {(adminRole === 'super_admin' || adminRole === 'coordinator') && (
          <Link to="/admin/provider-applications" className="inline-flex rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-ink hover:border-brand">
            {t.applyProvider.title}
          </Link>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="h-fit rounded-lg border border-border bg-card p-4 xl:sticky xl:top-6">
          <nav aria-label={t.adminPortal.title} className="grid grid-cols-2 gap-2 xl:grid-cols-1">
            {navItems
              .filter((item) => item.visible)
              .map((item) => (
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
          {isAuditor && (
            <BackendNotice title={t.adminPortal.roles.auditor} body={t.adminPortal.readOnlyAuditorNotice} />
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
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                    <button type="button" disabled={!canSeeProvidersAndServices} onClick={() => setActiveTab('providers')} className="border border-border bg-card p-4 text-left transition-colors hover:border-brand disabled:cursor-not-allowed disabled:opacity-50">
                      <p className="text-xs text-ink-muted">{t.adminPortal.nav.providers}</p>
                      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">{organizations.length}</p>
                      <p className="mt-1 text-[11px] text-ink-muted">{t.adminPortal.nav.providers}</p>
                    </button>
                    <button type="button" disabled={!canSeeProvidersAndServices} onClick={() => setActiveTab('services')} className="border border-border bg-card p-4 text-left transition-colors hover:border-brand disabled:cursor-not-allowed disabled:opacity-50">
                      <p className="text-xs text-ink-muted">{t.adminPortal.nav.services}</p>
                      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">{services.length}</p>
                      <p className="mt-1 text-[11px] text-ink-muted">{t.adminPortal.nav.services}</p>
                    </button>
                    <button type="button" onClick={() => setActiveTab('requests')} className="border border-border bg-card p-4 text-left transition-colors hover:border-brand">
                      <p className="text-xs text-ink-muted">{t.adminPortal.nav.requests}</p>
                      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">{requests.length}</p>
                      <p className="mt-1 text-[11px] text-ink-muted">{t.adminPortal.nav.requests}</p>
                    </button>
                    <button type="button" onClick={() => setActiveTab('appointments')} className="border border-border bg-card p-4 text-left transition-colors hover:border-brand">
                      <p className="text-xs text-ink-muted">{t.adminPortal.nav.appointments}</p>
                      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">{appointments.length}</p>
                      <p className="mt-1 text-[11px] text-ink-muted">{t.adminPortal.nav.appointments}</p>
                    </button>
                    <button type="button" onClick={() => setActiveTab('notifications')} className="border border-border bg-card p-4 text-left transition-colors hover:border-brand">
                      <p className="text-xs text-ink-muted">{t.adminPortal.nav.notifications}</p>
                      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">{notifications.filter((notification) => !notification.read_at).length}</p>
                      <p className="mt-1 text-[11px] text-ink-muted">{t.citizenDashboard.notifications.unreadLabel}</p>
                    </button>
                  </div>

                  <BackendNotice
                    title={t.adminPortal.title}
                    body={t.adminPortal.subtitle}
                  />
                  {adminRole === 'super_admin' && inviteTargetEmail && (
                    <section className="space-y-3 border border-border bg-card p-5">
                      <h2 className="font-serif text-lg font-semibold text-ink">{inviteText.title}</h2>
                      <p className="text-sm leading-6 text-ink-muted">{inviteText.description}</p>
                      <p className="font-mono text-xs text-ink-muted">{inviteTargetEmail}</p>
                      {adminInviteMessage && <p role="status" className="text-sm text-green-800">{adminInviteMessage}</p>}
                      {adminInviteError && <p role="alert" className="text-sm text-red-700">{adminInviteError}</p>}
                      <button type="button" onClick={()=>void sendAdminInvite()} disabled={invitingAdmin} className="h-10 rounded-md bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">{invitingAdmin ? inviteText.busy : inviteText.action}</button>
                    </section>
                  )}
                </div>
              )}

              {activeTab === 'providers' && (
                <div className="space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    {t.adminPortal.nav.providers}
                  </h2>
                  {organizations.length === 0 ? (
                    <div className="rounded-lg border border-border bg-card p-6 text-sm text-ink-muted">
                      {t.common.noData}
                    </div>
                  ) : (
                    <div className="divide-y divide-border rounded-lg border border-border bg-card">
                      {organizations.map((org) => (
                        <div key={org.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                          <div>
                            <p className="font-semibold text-ink">{org.name}</p>
                            <p className="text-xs text-ink-muted">
                              {org.provider_type || t.common.supportProviderFallback}
                            </p>
                          </div>
                          <StatusText
                            label={org.verified ? t.common.verifiedLabel : t.common.unverifiedLabel}
                            tone={org.verified ? 'success' : 'warning'}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'services' && (
                <div className="space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    {t.adminPortal.nav.services}
                  </h2>
                  {services.length === 0 ? (
                    <div className="rounded-lg border border-border bg-card p-6 text-sm text-ink-muted">
                      {t.common.noData}
                    </div>
                  ) : (
                    <div className="divide-y divide-border rounded-lg border border-border bg-card">
                      {services.map((srv) => (
                        <div key={srv.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                          <div>
                            <p className="font-semibold text-ink">{srv.name}</p>
                            <p className="text-xs text-ink-muted">
                              {srv.category || '—'} · {srv.location || '—'}
                            </p>
                          </div>
                          <StatusText
                            label={srv.active ? t.common.activeLabel : t.common.inactiveLabel}
                            tone={srv.active ? 'success' : 'neutral'}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'requests' && (
                <div className="space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    {t.adminPortal.nav.requests}
                  </h2>
                  {requests.length === 0 ? (
                    <div className="rounded-lg border border-border bg-card p-6 text-sm text-ink-muted">
                      {t.common.noData}
                    </div>
                  ) : (
                    <div className="divide-y divide-border rounded-lg border border-border bg-card">
                      {requests.map((req) => {
                        return (
                          <div key={req.id} className="p-4 space-y-3 text-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-xs text-ink">{req.reference_number}</span>
                              <StatusText label={req.status} tone="neutral" />
                            </div>
                            <p className="text-xs text-ink-muted">{req.description}</p>
                            {(req.preferred_appointment_date || req.preferred_appointment_time || req.preferred_consultation_mode || req.preferred_location || req.affordability_note) && (
                              <dl className="grid gap-2 border-t border-border pt-3 text-xs sm:grid-cols-2">
                                {req.preferred_appointment_date && (
                                  <div>
                                    <dt className="font-medium text-ink-muted">{t.citizenDashboard.requests.preferredDateLabel}</dt>
                                    <dd className="mt-0.5 text-ink">{req.preferred_appointment_date}</dd>
                                  </div>
                                )}
                                {req.preferred_appointment_time && (
                                  <div>
                                    <dt className="font-medium text-ink-muted">{t.citizenDashboard.requests.preferredTimeLabel}</dt>
                                    <dd className="mt-0.5 text-ink">{req.preferred_appointment_time}</dd>
                                  </div>
                                )}
                                {req.preferred_consultation_mode && (
                                  <div>
                                    <dt className="font-medium text-ink-muted">{t.citizenDashboard.requests.consultationModeLabel}</dt>
                                    <dd className="mt-0.5 text-ink">
                                      {req.preferred_consultation_mode === 'in_person'
                                        ? t.citizenDashboard.requests.consultationModeOptions.inPerson
                                        : req.preferred_consultation_mode === 'online'
                                          ? t.citizenDashboard.requests.consultationModeOptions.online
                                          : t.citizenDashboard.requests.consultationModeOptions.either}
                                    </dd>
                                  </div>
                                )}
                                {req.preferred_location && (
                                  <div>
                                    <dt className="font-medium text-ink-muted">{t.citizenDashboard.requests.preferredLocationLabel}</dt>
                                    <dd className="mt-0.5 text-ink">{req.preferred_location}</dd>
                                  </div>
                                )}
                                {req.affordability_note && (
                                  <div className="sm:col-span-2">
                                    <dt className="font-medium text-ink-muted">{t.citizenDashboard.requests.affordabilityLabel}</dt>
                                    <dd className="mt-0.5 text-ink">{req.affordability_note}</dd>
                                  </div>
                                )}
                              </dl>
                            )}

                            {(() => {
                              const relatedTicket = appointments.find((ticket) =>
                                ticket.request_id === req.id &&
                                !['Declined by organization', 'Declined by citizen', 'Cancelled', 'Completed'].includes(ticket.status)
                              );
                              const eligibleProviders = req.service_id
                                ? verifiedProviders.filter((provider) => services.some((service) =>
                                    service.id === req.service_id && service.organization_id === provider.id && service.active
                                  ))
                                : verifiedProviders;
                              if (relatedTicket) {
                                return (
                                  <div className="border-t border-border pt-3 text-xs text-ink-muted">
                                    <span className="font-semibold text-ink">Referral {relatedTicket.ticket_code}</span>
                                    {' · '}{relatedTicket.status}
                                    {relatedTicket.status === 'Draft' ? ' · Awaiting citizen consent' : ''}
                                  </div>
                                );
                              }
                              if (!canManageReferralWorkflow) return null;
                              return (
                                <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                                  <label className="sr-only" htmlFor={`request-provider-${req.id}`}>Verified Support Provider</label>
                                  <select
                                    id={`request-provider-${req.id}`}
                                    value={requestProviderSelections[req.id] ?? ''}
                                    onChange={(event) => setRequestProviderSelections((current) => ({ ...current, [req.id]: event.target.value }))}
                                    disabled={eligibleProviders.length === 0 || creatingReferralFor === req.id}
                                    className="h-10 rounded-md border border-border bg-surface px-3 text-sm text-ink"
                                  >
                                    <option value="">{eligibleProviders.length ? 'Select verified Support Provider' : 'No eligible verified provider is available'}</option>
                                    {eligibleProviders.map((provider) => (
                                      <option key={provider.id} value={provider.id}>{provider.name}</option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => void handleCreateReferral(req.id)}
                                    disabled={!eligibleProviders.length || creatingReferralFor === req.id}
                                    className="h-10 rounded-md bg-brand px-4 text-xs font-semibold text-white disabled:opacity-50"
                                  >
                                    {creatingReferralFor === req.id ? 'Preparing…' : 'Prepare referral'}
                                  </button>
                                  <p className="text-xs text-ink-muted sm:col-span-2">
                                    {language === 'rw'
                                      ? 'Umuturage azabanza kwemeza ko amakuru ye asangizwa iki kigo. Nta makuru azoherezwa mbere y’uburenganzira bwe.'
                                      : language === 'fr'
                                        ? 'Le citoyen devra autoriser le partage de ses informations avant l’envoi au prestataire.'
                                        : 'The citizen must consent before any request details are shared with the provider.'}
                                  </p>
                                </div>
                              );
                            })()}

                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'appointments' && (
                <div className="space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    {t.adminPortal.nav.appointments}
                  </h2>

                  {appointmentsError && (
                    <BackendNotice
                      title={t.common.unavailableFeature}
                      body={t.adminPortal.appointmentsBlockedNotice}
                    />
                  )}

                  {!isSuperAdmin && (
                    <BackendNotice title={t.adminPortal.roleLabel} body={t.adminPortal.superAdminOnlyNotice} />
                  )}

                  {appointments.length === 0 ? (
                    <div className="rounded-lg border border-border bg-card p-6 text-sm text-ink-muted">
                      {t.common.noData}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {appointments.map((ticket) => (
                        <article key={ticket.id} className="rounded-lg border border-border bg-card p-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                            <span className="font-mono text-xs font-semibold text-ink">{ticket.ticket_code}</span>
                            <StatusText
                              label={t.statuses.appointment[ticket.status] ?? ticket.status}
                              tone={appointmentStatusTone(ticket.status)}
                            />
                          </div>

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

                          {ticket.status === 'Draft' && (
                            <p className="text-xs leading-relaxed text-ink-muted">
                              {t.adminPortal.requestActions.awaitingConsent}
                            </p>
                          )}

                          {canManageReferralWorkflow && ticket.status === 'Reschedule requested' && (
                            <div className="border-t border-border pt-4 space-y-2">
                              <p className="text-xs leading-relaxed text-ink-muted">
                                {t.adminPortal.appointmentActions.rescheduleCoordinationNotice}
                              </p>
                              <button
                                type="button"
                                onClick={() => handleReopenRescheduledReferral(ticket.id)}
                                className="h-9 rounded-md border border-border bg-surface px-4 text-xs font-semibold text-ink hover:border-brand"
                              >
                                {t.adminPortal.appointmentActions.resendAfterReschedule}
                              </button>
                            </div>
                          )}

                          {/* Authorised Super Administrator controls only: propose_appointment_price() & confirm_appointment() */}
                          {isSuperAdmin && (
                            <div className="space-y-4 border-t border-border pt-4">
                              {(ticket.status === 'Received by organization' || ticket.status === 'Price change requested') && ticket.organization_response === 'Approved' && (
                                ticket.proposed_appointment_at && ticket.appointment_location ? (
                                  <div className="flex flex-wrap items-end gap-3">
                                    <div className="w-48">
                                      <label className="block text-xs font-medium text-ink mb-1">
                                        {t.adminPortal.appointmentActions.proposePriceLabel} ({t.common.rwfDefault})
                                      </label>
                                      <input
                                        type="number"
                                        min="0"
                                        step="100"
                                        placeholder="0"
                                        value={priceInputs[ticket.id] ?? ''}
                                        onChange={(e) =>
                                          setPriceInputs((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                                        }
                                        className="h-9 w-full rounded-md border border-border bg-surface px-3 font-mono text-sm text-ink"
                                      />
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleProposePrice(ticket.id)}
                                      className="h-9 rounded-md border border-border bg-surface px-4 text-xs font-semibold text-ink hover:border-brand"
                                    >
                                      {t.adminPortal.appointmentActions.submitPrice}
                                    </button>
                                  </div>
                                ) : (
                                  <p className="text-xs leading-relaxed text-ink-muted">
                                    {t.adminPortal.appointmentActions.awaitingProviderSchedule}
                                  </p>
                                )
                              )}

                              {ticket.status === 'Awaiting appointment confirmation' && (
                                <div className="space-y-3">
                                  {ticket.proposed_appointment_at && ticket.appointment_location ? (
                                    <div className="grid gap-3 sm:grid-cols-2">
                                      <div>
                                        <p className="text-xs font-medium text-ink-muted">{t.adminPortal.appointmentActions.confirmDateLabel}</p>
                                        <p className="mt-1 font-mono text-sm text-ink">{new Date(ticket.proposed_appointment_at).toLocaleString(language)}</p>
                                      </div>
                                      <div>
                                        <p className="text-xs font-medium text-ink-muted">{t.adminPortal.appointmentActions.confirmLocationLabel}</p>
                                        <p className="mt-1 text-sm text-ink">{ticket.appointment_location}</p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleConfirmAppointment(ticket.id)}
                                        className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover sm:col-span-2"
                                      >
                                        {t.adminPortal.appointmentActions.submitConfirm}
                                      </button>
                                    </div>
                                  ) : (
                                    <p className="text-xs leading-relaxed text-ink-muted">
                                      {t.adminPortal.appointmentActions.awaitingProviderSchedule}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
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
                    {t.adminPortal.nav.notifications}
                  </h2>
                  {notifications.length === 0 ? (
                    <div className="rounded-lg border border-border bg-card p-6 text-sm text-ink-muted">
                      {t.adminPortal.notificationsEmptyTitle}
                      <p className="mt-1">{t.adminPortal.notificationsEmptyBody}</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-border rounded-lg border border-border bg-card">
                      {notifications.map((notification) => {
                        const copy = getNotificationCopy(notification.notification_type, notification.title, notification.message, t);
                        return (
                        <article key={notification.id} className="space-y-1 p-4">
                          <p className="text-sm font-semibold text-ink">{copy.title}</p>
                          <p className="text-sm text-ink-muted">{copy.message}</p>
                          <p className="text-xs text-ink-muted">{new Date(notification.created_at).toLocaleString()} · {notification.read_at ? t.citizenDashboard.notifications.readLabel : t.citizenDashboard.notifications.unreadLabel}</p>
                          {!notification.read_at && <button type="button" disabled={markingNotificationId===notification.id} onClick={()=>void markNotificationRead(notification.id)} className="text-xs font-semibold text-brand underline disabled:opacity-50">{markReadLabel}</button>}
                        </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'audit' && (
                <div className="space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-ink">{t.adminPortal.nav.audit}</h2>
                  {auditError ? (
                    <BackendNotice title={t.adminPortal.nav.audit} body={t.adminPortal.auditUnavailableBody} />
                  ) : auditLogs.length === 0 ? (
                    <div className="rounded-lg border border-border bg-card p-6 text-sm text-ink-muted">
                      {t.common.noData}
                    </div>
                  ) : (
                    <div className="divide-y divide-border rounded-lg border border-border bg-card">
                      {auditLogs.map((log) => (
                        <div key={log.id} className="p-4 text-xs space-y-1">
                          <div className="flex flex-wrap justify-between gap-2">
                            <span className="font-mono font-semibold text-ink">
                              {log.action} · {log.entity_type}
                            </span>
                            <span className="tabular-nums text-ink-muted">
                              {new Date(log.created_at).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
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
