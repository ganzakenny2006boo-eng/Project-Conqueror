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
  fetchAdminBookingOffers,
  rpcAdminSendBookingOffer,
  rpcAdminConfirmBookingOffer,
  rpcConfirmAppointment,
  rpcReopenRescheduledReferral,
  rpcProposeAppointmentPrice,
  rpcCreateAppointmentTicket,
  markOwnNotificationRead,
  type SafeServiceError,
} from '../services/supabaseService';
import { getNotificationCopy, formatServiceError } from '../translations';
import type {
  AccountNotificationRow,
  BookingOfferRow,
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
  const [selectedProviderByRequest, setSelectedProviderByRequest] = useState<Record<string, string>>({});
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [bookingOffers, setBookingOffers] = useState<BookingOfferRow[]>([]);
  const [bookingDrafts, setBookingDrafts] = useState<Record<string, { appointmentAt: string; location: string; price: string; provider: string; message: string }>>({});
  const [bookingBusy, setBookingBusy] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<AppointmentTicketRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [auditError, setAuditError] = useState<SafeServiceError | null>(null);

  // Super Admin appointment controls state
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>({});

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
    const [orgRes, srvRes, reqRes, appRes, verifiedRes, publicServiceRes, notificationRes, bookingRes] = await Promise.all([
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
      fetchAdminBookingOffers(),
    ]);

    if (appRes.error) {
      setAppointmentsError(appRes.error);
    }

    const firstError = orgRes.error || srvRes.error || reqRes.error || appRes.error || verifiedRes.error || publicServiceRes.error || notificationRes.error || bookingRes.error;
    if (firstError) setError(formatServiceError(firstError, t));

    setOrganizations(orgRes.data ?? []);
    setVerifiedProviders(verifiedRes.data ?? []);
    setPublicServices(publicServiceRes.data ?? []);
    setNotifications(notificationRes.data ?? []);
    setServices(srvRes.data ?? []);
    setRequests(reqRes.data ?? []);
    setBookingOffers(bookingRes.data ?? []);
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

  const updateBookingDraft = (requestId: string, field: 'appointmentAt' | 'location' | 'price' | 'provider' | 'message', value: string) => {
    setBookingDrafts((previous) => ({
      ...previous,
      [requestId]: { appointmentAt: '', location: '', price: '', provider: '', message: '', ...previous[requestId], [field]: value },
    }));
  };

  const handleSendBookingOffer = async (requestId: string) => {
    if (!canManageReferralWorkflow) return;
    const draft = bookingDrafts[requestId];
    const price = Number(draft?.price ?? '');
    if (!draft?.appointmentAt || !draft.location?.trim() || !draft.price || !Number.isFinite(price) || price < 0) {
      setError(language === 'fr' ? 'Saisissez la date, le lieu et un prix RWF valide.' : language === 'rw' ? 'Shyiramo itariki, aho bizabera n’amafaranga yemewe mu RWF.' : 'Enter an appointment date, location and valid RWF price.');
      return;
    }
    const appointmentAt = new Date(draft.appointmentAt);
    if (Number.isNaN(appointmentAt.getTime()) || appointmentAt.getTime() <= Date.now()) {
      setError(language === 'fr' ? 'Choisissez une date future.' : language === 'rw' ? 'Hitamo igihe kizaza.' : 'Choose a future appointment date and time.');
      return;
    }
    setError(null);
    setActionMessage(null);
    setBookingBusy(requestId);
    const result = await rpcAdminSendBookingOffer({
      requestId,
      appointmentAt: appointmentAt.toISOString(),
      appointmentLocation: draft.location.trim(),
      proposedPrice: price,
      providerName: draft.provider?.trim() || undefined,
      citizenMessage: draft.message?.trim() || undefined,
    });
    setBookingBusy(null);
    if (result.error) {
      setError(formatServiceError(result.error, t));
      return;
    }
    setActionMessage(language === 'fr' ? 'La proposition de rendez-vous a été envoyée au citoyen.' : language === 'rw' ? 'Icyifuzo cya gahunda cyoherejwe ku muturage.' : 'Appointment proposal sent to the citizen.');
    await loadAdminData();
  };

  const handleConfirmCitizenBooking = async (offerId: string) => {
    if (!canManageReferralWorkflow) return;
    setError(null);
    setActionMessage(null);
    setBookingBusy(offerId);
    const result = await rpcAdminConfirmBookingOffer(offerId);
    setBookingBusy(null);
    if (result.error) {
      setError(formatServiceError(result.error, t));
      return;
    }
    setActionMessage(language === 'fr' ? 'Le rendez-vous est confirmé et le citoyen a été notifié.' : language === 'rw' ? 'Gahunda yemejwe kandi umuturage yamenyeshejwe.' : 'Appointment confirmed and the citizen has been notified.');
    await loadAdminData();
  };

  const handleCreateReferral = async (requestId: string) => {
    if (isAuditor) return;
    const organizationId = selectedProviderByRequest[requestId];
    if (!organizationId) {
      setError(t.common.requiredField);
      return;
    }
    setError(null);
    setActionMessage(null);
    const res = await rpcCreateAppointmentTicket(requestId, organizationId);
    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }
    setActionMessage(t.common.successSaved);
    setSelectedProviderByRequest((prev) => {
      const next = { ...prev };
      delete next[requestId];
      return next;
    });
    await loadAdminData();
  };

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
                        const matchingServiceProviderIds = new Set(
                          publicServices
                            .filter((service) => service.id === req.service_id)
                            .map((service) => service.organization_id)
                        );
                        const providerOptions = req.service_id
                          ? verifiedProviders.filter((provider) => matchingServiceProviderIds.has(provider.id))
                          : verifiedProviders;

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
                              const offer = bookingOffers.find((item) => item.request_id === req.id && ['Offered', 'Accepted', 'Change requested', 'Confirmed'].includes(item.status));
                              if (offer) {
                                return (
                                  <div className="border-t border-border pt-3 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <p className="text-xs font-semibold text-ink">{language === 'fr' ? 'Proposition de rendez-vous' : language === 'rw' ? 'Icyifuzo cya gahunda' : 'Appointment proposal'}</p>
                                      <StatusText label={offer.status} tone={offer.status === 'Confirmed' ? 'success' : 'neutral'} />
                                    </div>
                                    <p className="text-xs text-ink-muted">{new Date(offer.appointment_at).toLocaleString()} · {offer.appointment_location} · {Number(offer.proposed_price).toLocaleString()} RWF {offer.provider_name ? '· ' + offer.provider_name : ''}</p>
                                    {offer.status === 'Accepted' && (
                                      <button type="button" disabled={bookingBusy === offer.id || !canManageReferralWorkflow} onClick={() => handleConfirmCitizenBooking(offer.id)} className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white disabled:opacity-50">
                                        {language === 'fr' ? 'Confirmer le rendez-vous' : language === 'rw' ? 'Emeza gahunda' : 'Confirm appointment'}
                                      </button>
                                    )}
                                    {offer.status === 'Change requested' && canManageReferralWorkflow && (
                                      <p className="text-xs text-ink-muted">{language === 'fr' ? 'Le citoyen demande un changement. Modifiez la proposition ci-dessous.' : language === 'rw' ? 'Umuturage yasabye guhindura gahunda. Ohereza ikindi cyifuzo hepfo.' : 'The citizen requested a change. Send a revised proposal below.'}</p>
                                    )}
                                  </div>
                                );
                              }
                              return null;
                            })()}
                            {canManageReferralWorkflow && !bookingOffers.some((item) => item.request_id === req.id && ['Offered', 'Accepted', 'Confirmed'].includes(item.status)) && (
                              <div className="border-t border-border pt-3 space-y-3">
                                <h3 className="text-xs font-semibold text-ink">{language === 'fr' ? 'Envoyer une proposition au citoyen' : language === 'rw' ? 'Ohereza icyifuzo cy’igihe cyo kubonana ku muturage' : 'Send an appointment proposal to the citizen'}</h3>
                                <div className="grid gap-2 sm:grid-cols-2">
                                  <label className="text-xs text-ink-muted">{language === 'fr' ? 'Date et heure' : language === 'rw' ? 'Itariki n’isaha' : 'Appointment date and time'}
                                    <input type="datetime-local" min={new Date().toISOString().slice(0,16)} value={bookingDrafts[req.id]?.appointmentAt ?? ''} onChange={(e) => updateBookingDraft(req.id, 'appointmentAt', e.target.value)} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink" />
                                  </label>
                                  <label className="text-xs text-ink-muted">{language === 'fr' ? 'Lieu / lien de consultation' : language === 'rw' ? 'Aho bizabera / umurongo wa interineti' : 'Location / online meeting details'}
                                    <input value={bookingDrafts[req.id]?.location ?? ''} onChange={(e) => updateBookingDraft(req.id, 'location', e.target.value)} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink" placeholder="District, facility or meeting details" />
                                  </label>
                                  <label className="text-xs text-ink-muted">{language === 'fr' ? 'Prix proposé (RWF)' : language === 'rw' ? 'Amafaranga asabwa (RWF)' : 'Proposed price (RWF)'}
                                    <input type="number" min="0" step="1" value={bookingDrafts[req.id]?.price ?? ''} onChange={(e) => updateBookingDraft(req.id, 'price', e.target.value)} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink" />
                                  </label>
                                  <label className="text-xs text-ink-muted">{language === 'fr' ? 'Prestataire (facultatif)' : language === 'rw' ? 'Utanga serivisi (si ngombwa)' : 'Provider (optional)'}
                                    <input value={bookingDrafts[req.id]?.provider ?? ''} onChange={(e) => updateBookingDraft(req.id, 'provider', e.target.value)} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink" />
                                  </label>
                                </div>
                                <label className="block text-xs text-ink-muted">{language === 'fr' ? 'Message au citoyen (facultatif)' : language === 'rw' ? 'Ubutumwa bugenewe umuturage (si ngombwa)' : 'Message to citizen (optional)'}
                                  <textarea rows={2} value={bookingDrafts[req.id]?.message ?? ''} onChange={(e) => updateBookingDraft(req.id, 'message', e.target.value)} className="mt-1 w-full rounded-md border border-border bg-surface p-2 text-sm text-ink" />
                                </label>
                                <button type="button" disabled={bookingBusy === req.id} onClick={() => handleSendBookingOffer(req.id)} className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white disabled:opacity-50">
                                  {bookingBusy === req.id ? (language === 'fr' ? 'Envoi…' : language === 'rw' ? 'Birimo koherezwa…' : 'Sending…') : (language === 'fr' ? 'Envoyer la proposition' : language === 'rw' ? 'Ohereza icyifuzo' : 'Send proposal to citizen')}
                                </button>
                              </div>
                            )}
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
