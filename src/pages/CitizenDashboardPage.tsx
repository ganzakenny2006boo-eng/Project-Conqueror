import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackendNotice } from '../components/BackendNotice';
import { BrandEmblem } from '../components/BrandMark';
import { EmptyState } from '../components/EmptyState';
import { appointmentStatusTone, ErrorBanner, StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  createCitizenRequest,
  fetchAccountNotifications,
  fetchCitizenBookingOffers,
  rpcCitizenDecideBookingOffer,
  fetchActivePublicServices,
  fetchAppointmentHistory,
  fetchCitizenAppointments,
  fetchCitizenConsentRecords,
  fetchCitizenNotifications,
  fetchCitizenRequests,
  fetchRequestHistory,
  fetchVerifiedProviders,
  rpcDecideAppointmentPrice,
  rpcGrantReferralConsent,
  rpcDeclineReferralConsent,
  type SafeServiceError,
  updateCitizenProfile,
  saveOwnLanguagePreference,
  withdrawCitizenConsent,
  markOwnNotificationRead,
} from '../services/supabaseService';
import { getNotificationCopy, formatServiceError, normalizeLanguage } from '../translations';
import { getPublicSupportContent } from '../data/publicSupportDirectory';
import type {
  AccountNotificationRow,
  BookingOfferRow,
  AppointmentTicketHistoryRow,
  AppointmentTicketRow,
  ConsentRecordRow,
  LanguageCode,
  NotificationRow,
  OrganizationRow,
  PublicServiceWithProvider,
  RequestRow,
  RequestStatusHistoryRow,
} from '../types/database';

type CitizenTab =
  | 'overview'
  | 'find_support'
  | 'requests'
  | 'referrals'
  | 'appointments'
  | 'notifications'
  | 'tracking'
  | 'profile';

function generateReferenceNumber(): string {
  const year = new Date().getFullYear();
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `PC-${year}-${suffix}`;
}

export function CitizenDashboardPage() {
  const { t, setLanguage, language } = useLanguage();
  const { user, citizenProfile, refreshAccountRole } = useAuth();
  const publicContent = getPublicSupportContent(language);

  const [activeTab, setActiveTab] = useState<CitizenTab>('overview');
  const [concernSearch, setConcernSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appointmentsError, setAppointmentsError] = useState<SafeServiceError | null>(null);
  const [withdrawError, setWithdrawError] = useState<SafeServiceError | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [markingNotificationId, setMarkingNotificationId] = useState<string | null>(null);

  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [consents, setConsents] = useState<ConsentRecordRow[]>([]);
  const [appointments, setAppointments] = useState<AppointmentTicketRow[]>([]);
  const [bookingOffers, setBookingOffers] = useState<BookingOfferRow[]>([]);
  const [bookingDecisionBusy, setBookingDecisionBusy] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [accountNotifications, setAccountNotifications] = useState<AccountNotificationRow[]>([]);
  const [requestHistory, setRequestHistory] = useState<RequestStatusHistoryRow[]>([]);
  const [appointmentHistory, setAppointmentHistory] = useState<AppointmentTicketHistoryRow[]>([]);
  const [providers, setProviders] = useState<OrganizationRow[]>([]);
  const [services, setServices] = useState<PublicServiceWithProvider[]>([]);

  // New request form
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [requestDescription, setRequestDescription] = useState('');
  const [preferredAppointmentDate, setPreferredAppointmentDate] = useState('');
  const [preferredAppointmentTime, setPreferredAppointmentTime] = useState('');
  const [preferredConsultationMode, setPreferredConsultationMode] = useState<'in_person' | 'online' | 'either'>('either');
  const [preferredLocation, setPreferredLocation] = useState('');
  const [affordabilityNote, setAffordabilityNote] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [consentChecks, setConsentChecks] = useState<Record<string, boolean>>({});
  const [consentBusyTicketId, setConsentBusyTicketId] = useState<string | null>(null);

  // Tracking filter
  const [trackingQuery, setTrackingQuery] = useState('');

  // Profile form
  const [profileFullName, setProfileFullName] = useState(citizenProfile?.full_name ?? '');
  const [profileLang, setProfileLang] = useState<LanguageCode>(
    normalizeLanguage(citizenProfile?.preferred_language)
  );
  const [profileDistrict, setProfileDistrict] = useState(citizenProfile?.district ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (citizenProfile) {
      setProfileFullName(citizenProfile.full_name);
      setProfileLang(normalizeLanguage(citizenProfile.preferred_language));
      setProfileDistrict(citizenProfile.district ?? '');
    }
  }, [citizenProfile]);

  const loadDashboardData = useCallback(async () => {
    if (!user || !citizenProfile) return;
    setLoading(true);
    setError(null);
    setAppointmentsError(null);
    setWithdrawError(null);

    const [reqRes, conRes, appRes, notifRes, accNotifRes, provRes, srvRes, bookingRes] = await Promise.all([
      fetchCitizenRequests(citizenProfile.id),
      fetchCitizenConsentRecords(citizenProfile.id),
      fetchCitizenAppointments(citizenProfile.id),
      fetchCitizenNotifications(citizenProfile.id),
      fetchAccountNotifications(user.id),
      fetchVerifiedProviders(),
      fetchActivePublicServices(),
      fetchCitizenBookingOffers(user.id),
    ]);

    if (appRes.error) {
      setAppointmentsError(appRes.error);
    }

    const firstError =
      reqRes.error ||
      conRes.error ||
      notifRes.error ||
      accNotifRes.error ||
      provRes.error ||
      srvRes.error ||
      bookingRes.error;
    if (firstError) setError(formatServiceError(firstError, t));

    const reqRows = reqRes.data ?? [];
    const appRows = appRes.data ?? [];
    setRequests(reqRows);
    setConsents(conRes.data ?? []);
    setAppointments(appRows);
    setBookingOffers(bookingRes.data ?? []);
    setNotifications(notifRes.data ?? []);
    setAccountNotifications(accNotifRes.data ?? []);
    setProviders(provRes.data ?? []);
    setServices(srvRes.data ?? []);

    const [reqHistRes, appHistRes] = await Promise.all([
      fetchRequestHistory(reqRows.map((r) => r.id)),
      fetchAppointmentHistory(appRows.map((a) => a.id)),
    ]);
    if (reqHistRes.error || appHistRes.error) {
      const historyError = reqHistRes.error || appHistRes.error;
      if (historyError) setError(formatServiceError(historyError, t));
    }
    setRequestHistory(reqHistRes.data ?? []);
    setAppointmentHistory(appHistRes.data ?? []);
    setLoading(false);
  }, [citizenProfile, t, user]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!citizenProfile) return;
    setError(null);
    setActionMessage(null);

    if (!requestDescription.trim()) {
      setError(t.common.requiredField);
      return;
    }

    setSubmittingRequest(true);
    const res = await createCitizenRequest({
      citizen_id: citizenProfile.id,
      service_id: selectedServiceId || null,
      reference_number: generateReferenceNumber(),
      description: requestDescription.trim(),
      preferred_appointment_date: preferredAppointmentDate || null,
      preferred_appointment_time: preferredAppointmentTime || null,
      preferred_consultation_mode: preferredConsultationMode,
      preferred_location: preferredLocation.trim() || null,
      affordability_note: affordabilityNote.trim() || null,
    });
    setSubmittingRequest(false);

    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }

    setRequestDescription('');
    setPreferredAppointmentDate('');
    setPreferredAppointmentTime('');
    setPreferredConsultationMode('either');
    setPreferredLocation('');
    setAffordabilityNote('');
    setSelectedServiceId('');
    setActionMessage(t.citizenDashboard.requests.createdSuccess);
    await loadDashboardData();
  };

  const handleBookingDecision = async (offerId: string, decision: 'Accepted' | 'Declined' | 'Change requested') => {
    setError(null);
    setActionMessage(null);
    setBookingDecisionBusy(offerId);
    const result = await rpcCitizenDecideBookingOffer(offerId, decision);
    setBookingDecisionBusy(null);
    if (result.error) {
      setError(formatServiceError(result.error, t));
      return;
    }
    setActionMessage(language === 'fr' ? 'Votre réponse a été envoyée à Project Conqueror.' : language === 'rw' ? 'Igisubizo cyawe cyoherejwe kuri Project Conqueror.' : 'Your response has been sent to Project Conqueror.');
    await loadDashboardData();
  };

  const handleWithdrawConsent = async (consentId: string) => {
    if (!citizenProfile) return;
    setError(null);
    setWithdrawError(null);
    setActionMessage(null);
    const res = await withdrawCitizenConsent(consentId);
    if (res.error) {
      setWithdrawError(res.error);
      setError(
        res.error === 'permission_denied'
          ? t.citizenDashboard.referrals.withdrawPermissionNotice
          : formatServiceError(res.error, t)
      );
      return;
    }
    setActionMessage(t.common.successSaved);
    await loadDashboardData();
  };

  const handleGrantReferralConsent = async (ticketId: string) => {
    if (!consentChecks[ticketId]) {
      setError(t.citizenDashboard.appointments.consentRequiredNotice);
      return;
    }
    setError(null);
    setActionMessage(null);
    setConsentBusyTicketId(ticketId);
    const res = await rpcGrantReferralConsent(ticketId, profileLang);
    setConsentBusyTicketId(null);
    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }
    setConsentChecks((prev) => ({ ...prev, [ticketId]: false }));
    setActionMessage(t.citizenDashboard.appointments.consentSentSuccess);
    await loadDashboardData();
  };

  const handleDeclineReferralConsent = async (ticketId: string) => {
    setError(null);
    setActionMessage(null);
    setConsentBusyTicketId(ticketId);
    const res = await rpcDeclineReferralConsent(ticketId);
    setConsentBusyTicketId(null);
    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }
    setActionMessage(t.citizenDashboard.appointments.consentDeclinedSuccess);
    await loadDashboardData();
  };

  const handlePriceDecision = async (ticketId: string, decision: 'Accepted' | 'Declined') => {
    setError(null);
    setActionMessage(null);
    const res = await rpcDecideAppointmentPrice(ticketId, decision);
    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }
    setActionMessage(t.common.successSaved);
    await loadDashboardData();
  };

  const markNotificationRead = async (id: string, kind: 'account' | 'citizen') => {
    setMarkingNotificationId(id);
    const result = await markOwnNotificationRead(id, kind);
    if (result.error) setError(formatServiceError(result.error, t));
    else await loadDashboardData();
    setMarkingNotificationId(null);
  };

  const markReadLabel = language === 'fr' ? 'Marquer comme lu' : language === 'rw' ? 'Shyira ko wasomye' : 'Mark as read';

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!citizenProfile) return;
    setError(null);
    setActionMessage(null);

    if (!profileFullName.trim()) {
      setError(t.common.requiredField);
      return;
    }

    setSavingProfile(true);
    const res = await updateCitizenProfile(citizenProfile.id, {
      full_name: profileFullName.trim(),
      preferred_language: profileLang,
      district: profileDistrict.trim() || null,
    });
    setSavingProfile(false);

    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }

    setLanguage(profileLang);
    await saveOwnLanguagePreference(profileLang);
    await refreshAccountRole();
    setActionMessage(t.citizenDashboard.profile.savedMessage);
  };

  const filteredRequestsHistory = useMemo(() => {
    const q = trackingQuery.trim().toLowerCase();
    if (!q) return requestHistory;
    const matchingReqIds = new Set(
      requests.filter((r) => r.reference_number.toLowerCase().includes(q)).map((r) => r.id)
    );
    return requestHistory.filter((h) => matchingReqIds.has(h.request_id));
  }, [requestHistory, requests, trackingQuery]);

  const filteredAppointmentHistory = useMemo(() => {
    const q = trackingQuery.trim().toLowerCase();
    if (!q) return appointmentHistory;
    const matchingTicketIds = new Set(
      appointments.filter((a) => a.ticket_code.toLowerCase().includes(q)).map((a) => a.id)
    );
    return appointmentHistory.filter((h) => matchingTicketIds.has(h.appointment_ticket_id));
  }, [appointmentHistory, appointments, trackingQuery]);

  const navItems: { id: CitizenTab; label: string }[] = [
    { id: 'overview', label: t.citizenDashboard.nav.overview },
    { id: 'find_support', label: t.citizenDashboard.nav.findSupport },
    { id: 'requests', label: t.citizenDashboard.nav.requests },
    { id: 'referrals', label: t.citizenDashboard.nav.referrals },
    { id: 'appointments', label: t.citizenDashboard.nav.appointments },
    { id: 'notifications', label: t.citizenDashboard.nav.notifications },
    { id: 'tracking', label: t.citizenDashboard.nav.tracking },
    { id: 'profile', label: t.citizenDashboard.nav.profile },
  ];

  const requestRefById = useMemo(
    () => new Map(requests.map((r) => [r.id, r.reference_number])),
    [requests]
  );

  const ticketCodeById = useMemo(
    () => new Map(appointments.map((a) => [a.id, a.ticket_code])),
    [appointments]
  );

  const providerNameById = useMemo(
    () => new Map(providers.map((p) => [p.id, p.name])),
    [providers]
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-6 border-b border-border pb-5 space-y-2">
        <div className="flex items-center gap-2.5">
          <BrandEmblem className="h-6 w-6 shrink-0" />
          <p className="text-xs font-medium text-brand">{t.citizenDashboard.title}</p>
        </div>
        <h1 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
          {t.citizenDashboard.welcomePrefix} {citizenProfile?.full_name}
        </h1>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3">
          <nav aria-label={t.citizenDashboard.title} className="flex flex-wrap gap-1.5 lg:flex-col">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setActionMessage(null);
                  setError(null);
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

        {/* Main Workspace */}
        <main className="lg:col-span-9 space-y-6">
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
              {/* OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-lg border border-border bg-card p-4">
                      <p className="text-xs text-ink-muted">{t.citizenDashboard.overview.requestsCount}</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                        {requests.length}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-card p-4">
                      <p className="text-xs text-ink-muted">{t.citizenDashboard.overview.referralsCount}</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                        {consents.length}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-card p-4">
                      <p className="text-xs text-ink-muted">{t.citizenDashboard.overview.appointmentsCount}</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                        {appointments.length}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-card p-4">
                      <p className="text-xs text-ink-muted">{t.citizenDashboard.overview.unreadNotifications}</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                        {notifications.filter((n) => !n.read_at).length + accountNotifications.filter((n) => !n.read_at).length}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg border border-border bg-card p-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <h2 className="font-serif text-lg font-semibold text-ink">
                        {t.citizenDashboard.overview.quickFindTitle}
                      </h2>
                      <p className="text-sm text-ink-muted">{t.citizenDashboard.overview.quickFindBody}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('requests')}
                      className="h-10 rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover whitespace-nowrap shrink-0"
                    >
                      {t.citizenDashboard.requests.newRequestTitle}
                    </button>
                  </div>

                  <div className="rounded-lg border border-border bg-card p-6 space-y-4">
                    <h2 className="font-serif text-lg font-semibold text-ink">
                      {t.citizenDashboard.overview.recentNotificationsTitle}
                    </h2>
                    {notifications.length === 0 && accountNotifications.length === 0 ? (
                      <p className="text-sm text-ink-muted">{t.citizenDashboard.notifications.emptyBody}</p>
                    ) : (
                      <ul className="divide-y divide-border">
                        {notifications.slice(0, 3).map((item) => (
                          <li key={item.id} className="py-3 space-y-1">
                            <p className="text-sm font-medium text-ink">{item.title}</p>
                            <p className="text-xs text-ink-muted">{item.message}</p>
                          </li>
                        ))}
                        {accountNotifications.slice(0, 3).map((item) => {
                          const copy = getNotificationCopy(item.notification_type, item.title, item.message, t);
                          return (
                            <li key={item.id} className="py-3 space-y-1">
                              <p className="text-sm font-medium text-ink">{copy.title}</p>
                              <p className="text-xs text-ink-muted">{copy.message}</p>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {/* FIND SUPPORT */}
              {activeTab === 'find_support' && (
                <div className="space-y-8">
                  <section className="space-y-3">
                    <div className="space-y-1">
                      <h2 className="font-serif text-xl font-semibold text-ink">{publicContent.proposedProvidersTitle}</h2>
                      <p className="text-sm leading-relaxed text-ink-muted">{publicContent.proposedProvidersIntro}</p>
                    </div>
                    <div className="rounded-md border border-border bg-surface px-4 py-3 text-xs leading-5 text-ink-muted">
                      {publicContent.providerNotice}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {publicContent.providers.map((provider) => (
                        <article key={provider.name} className="min-w-0 border border-border bg-card p-4">
                          <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">{provider.kind}</p>
                          <h3 className="mt-2 font-serif text-lg font-semibold text-ink">{provider.name}</h3>
                        </article>
                      ))}
                      <article className="min-w-0 border border-dashed border-border bg-surface p-4">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">{publicContent.additionalClinics}</p>
                        <h3 className="mt-2 font-serif text-lg font-semibold text-ink">{publicContent.additionalClinics}</h3>
                        <p className="mt-1 text-xs leading-5 text-ink-muted">{publicContent.additionalClinicsDescription}</p>
                      </article>
                    </div>
                  </section>

                  <section className="space-y-4 border-t border-border pt-6">
                    <div className="space-y-1">
                      <h2 className="font-serif text-xl font-semibold text-ink">{t.providersPage.title}</h2>
                      <p className="text-sm text-ink-muted">{t.providersPage.subtitle}</p>
                    </div>
                    {providers.length === 0 ? (
                      <p className="border-l-2 border-border py-2 pl-3 text-sm text-ink-muted">{t.providersPage.emptyBody}</p>
                    ) : (
                      <div className="grid gap-4 md:grid-cols-2">
                        {providers.map((p) => (
                          <article key={p.id} className="border border-border bg-card p-5 space-y-2">
                            <div className="flex items-center justify-between text-xs text-ink-muted">
                              <span>{p.provider_type || t.providersPage.title}</span>
                              <StatusText label={t.common.verifiedLabel} tone="success" />
                            </div>
                            <h3 className="font-serif text-lg font-semibold text-ink">{p.name}</h3>
                            {p.description && <p className="text-sm text-ink-muted">{p.description}</p>}
                            {p.address && <p className="text-xs text-ink-muted">{p.address}</p>}
                          </article>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="space-y-4 border-t border-border pt-6">
                    <div className="space-y-1">
                      <h2 className="font-serif text-xl font-semibold text-ink">{t.servicesPage.title}</h2>
                      <p className="text-sm text-ink-muted">{t.servicesPage.subtitle}</p>
                    </div>
                    {services.length === 0 ? (
                      <p className="border-l-2 border-border py-2 pl-3 text-sm text-ink-muted">{t.servicesPage.emptyBody}</p>
                    ) : (
                      <div className="grid gap-4 md:grid-cols-2">
                        {services.map((s) => (
                          <article key={s.id} className="border border-border bg-card p-5 space-y-3">
                            <div className="space-y-1">
                              <h3 className="font-serif text-base font-semibold text-ink">{s.name}</h3>
                              {s.organization?.name && <p className="text-xs text-ink-muted">{s.organization.name}</p>}
                            </div>
                            {s.description && <p className="text-sm text-ink-muted">{s.description}</p>}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedServiceId(s.id);
                                setActiveTab('requests');
                              }}
                              className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover"
                            >
                              {t.servicesPage.requestThisService}
                            </button>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="space-y-4 border-t border-border pt-6">
                    <div className="space-y-1">
                      <h2 className="font-serif text-xl font-semibold text-ink">{publicContent.concernsTitle}</h2>
                      <p className="text-sm leading-relaxed text-ink-muted">{publicContent.concernsIntro}</p>
                    </div>
                    <label className="block max-w-xl">
                      <span className="sr-only">{t.providersPage.searchPlaceholder}</span>
                      <input
                        type="search"
                        value={concernSearch}
                        onChange={(event) => setConcernSearch(event.target.value)}
                        placeholder={t.providersPage.searchPlaceholder}
                        className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                      />
                    </label>
                    <div className="grid gap-3 md:grid-cols-2">
                      {publicContent.concerns
                        .filter((concern) => {
                          const query = concernSearch.trim().toLocaleLowerCase();
                          return !query || concern.title.toLocaleLowerCase().includes(query) || concern.description.toLocaleLowerCase().includes(query);
                        })
                        .map((concern) => (
                          <article key={concern.title} className="flex flex-col justify-between gap-3 border border-border bg-card p-4">
                            <div className="space-y-1">
                              <h3 className="text-sm font-semibold text-ink">{concern.title}</h3>
                              <p className="text-xs leading-5 text-ink-muted">{concern.description}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedServiceId('');
                                setRequestDescription(concern.title + ': ' + concern.description);
                                setActiveTab('requests');
                                setActionMessage(null);
                                setError(null);
                              }}
                              className="self-start text-xs font-semibold text-brand underline underline-offset-4 hover:text-brand-hover"
                            >
                              {publicContent.requestSupport}
                            </button>
                          </article>
                        ))}
                    </div>
                    <p className="text-xs leading-5 text-ink-muted">{publicContent.concernsDisclaimer}</p>
                  </section>
                </div>
              )}

              {/* MY REQUESTS */}
              {activeTab === 'requests' && (
                <div className="space-y-6">
                  <section className="rounded-lg border border-border bg-card p-6 space-y-4">
                    <h2 className="font-serif text-xl font-semibold text-ink">
                      {t.citizenDashboard.requests.newRequestTitle}
                    </h2>
                    <form onSubmit={handleSubmitRequest} className="space-y-4">
                      <div>
                        <label htmlFor="req-service" className="block text-xs font-medium text-ink mb-1.5">
                          {t.citizenDashboard.requests.serviceSelectLabel}
                        </label>
                        <select
                          id="req-service"
                          value={selectedServiceId}
                          onChange={(e) => setSelectedServiceId(e.target.value)}
                          className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                        >
                          <option value="">{t.citizenDashboard.requests.serviceOptionalOption}</option>
                          {services.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} {s.organization?.name ? `— ${s.organization.name}` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="req-desc" className="block text-xs font-medium text-ink mb-1.5">
                          {t.citizenDashboard.requests.descriptionLabel}
                        </label>
                        <textarea
                          id="req-desc"
                          required
                          rows={4}
                          value={requestDescription}
                          onChange={(e) => setRequestDescription(e.target.value)}
                          placeholder={t.citizenDashboard.requests.descriptionPlaceholder}
                          className="w-full rounded-md border border-border bg-surface p-3 text-sm text-ink"
                        />
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="req-date" className="block text-xs font-medium text-ink mb-1.5">{t.citizenDashboard.requests.preferredDateLabel}</label>
                          <input id="req-date" type="date" min={new Date().toISOString().slice(0, 10)} value={preferredAppointmentDate} onChange={(e) => setPreferredAppointmentDate(e.target.value)} className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink" />
                        </div>
                        <div>
                          <label htmlFor="req-time" className="block text-xs font-medium text-ink mb-1.5">{t.citizenDashboard.requests.preferredTimeLabel}</label>
                          <input id="req-time" type="text" value={preferredAppointmentTime} onChange={(e) => setPreferredAppointmentTime(e.target.value)} placeholder={t.citizenDashboard.requests.preferredTimePlaceholder} className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink" />
                        </div>
                        <div>
                          <label htmlFor="req-mode" className="block text-xs font-medium text-ink mb-1.5">{t.citizenDashboard.requests.consultationModeLabel}</label>
                          <select id="req-mode" value={preferredConsultationMode} onChange={(e) => setPreferredConsultationMode(e.target.value as 'in_person' | 'online' | 'either')} className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink">
                            <option value="either">{t.citizenDashboard.requests.consultationModeOptions.either}</option>
                            <option value="in_person">{t.citizenDashboard.requests.consultationModeOptions.inPerson}</option>
                            <option value="online">{t.citizenDashboard.requests.consultationModeOptions.online}</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="req-location" className="block text-xs font-medium text-ink mb-1.5">{t.citizenDashboard.requests.preferredLocationLabel}</label>
                          <input id="req-location" type="text" value={preferredLocation} onChange={(e) => setPreferredLocation(e.target.value)} className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink" />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="req-budget" className="block text-xs font-medium text-ink mb-1.5">{t.citizenDashboard.requests.affordabilityLabel}</label>
                        <input id="req-budget" type="text" value={affordabilityNote} onChange={(e) => setAffordabilityNote(e.target.value)} className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink" />
                      </div>

                      <button
                        type="submit"
                        disabled={submittingRequest}
                        className="h-10 rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
                      >
                        {t.citizenDashboard.requests.submitButton}
                      </button>
                    </form>
                  </section>

                  <section className="space-y-4">
                    <h2 className="font-serif text-xl font-semibold text-ink">
                      {t.citizenDashboard.requests.title}
                    </h2>
                    {requests.length === 0 ? (
                      <EmptyState
                        title={t.citizenDashboard.requests.emptyTitle}
                        description={t.citizenDashboard.requests.emptyBody}
                      />
                    ) : (
                      <div className="space-y-3">
                        {requests.map((req) => (
                          <article key={req.id} className="rounded-lg border border-border bg-card p-5 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-xs font-medium text-ink">
                                {t.citizenDashboard.requests.referenceLabel}: {req.reference_number}
                              </span>
                              <StatusText label={req.status} tone="neutral" />
                            </div>
                            <p className="text-sm leading-relaxed text-ink-muted">{req.description}</p>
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
                            <p className="text-xs text-ink-muted tabular-nums">
                              {t.citizenDashboard.requests.createdLabel}:{' '}
                              {new Date(req.created_at).toLocaleString()}
                            </p>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* MY REFERRALS & CONSENT */}
              {activeTab === 'referrals' && (
                <div className="space-y-6">
                  <div className="space-y-1">
                    <h2 className="font-serif text-xl font-semibold text-ink">
                      {t.citizenDashboard.referrals.title}
                    </h2>
                    <p className="text-sm text-ink-muted">{t.citizenDashboard.referrals.subtitle}</p>
                  </div>

                  {withdrawError && (
                    <BackendNotice
                      title={t.common.unavailableFeature}
                      body={t.citizenDashboard.referrals.withdrawPermissionNotice}
                    />
                  )}

                  {consents.length === 0 ? (
                    <EmptyState
                      title={t.citizenDashboard.referrals.emptyTitle}
                      description={t.citizenDashboard.referrals.emptyBody}
                    />
                  ) : (
                    <div className="space-y-4">
                      {consents.map((record) => {
                        const withdrawn = Boolean(record.withdrawn_at) || !record.consent_given;
                        return (
                          <article key={record.id} className="rounded-lg border border-border bg-card p-5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <StatusText
                                label={
                                  withdrawn
                                    ? t.citizenDashboard.referrals.consentWithdrawnLabel
                                    : t.citizenDashboard.referrals.consentGivenLabel
                                }
                                tone={withdrawn ? 'warning' : 'success'}
                              />
                              {record.request_id && requestRefById.get(record.request_id) && (
                                <span className="font-mono text-xs text-ink-muted">
                                  {requestRefById.get(record.request_id)}
                                </span>
                              )}
                            </div>

                            <p className="text-xs font-medium text-ink">
                              {t.citizenDashboard.referrals.providerLabel}:{' '}
                              {record.organization_id
                                ? (providerNameById.get(record.organization_id) ??
                                    t.common.supportProviderFallback)
                                : t.common.supportProviderFallback}
                            </p>

                            {record.consent_text && (
                              <p className="text-sm leading-relaxed text-ink-muted">{record.consent_text}</p>
                            )}

                            <div className="flex flex-wrap gap-4 text-xs text-ink-muted tabular-nums">
                              {record.consented_at && (
                                <span>
                                  {t.citizenDashboard.referrals.consentedAtLabel}:{' '}
                                  {new Date(record.consented_at).toLocaleString()}
                                </span>
                              )}
                              {record.withdrawn_at && (
                                <span>
                                  {t.citizenDashboard.referrals.withdrawnAtLabel}:{' '}
                                  {new Date(record.withdrawn_at).toLocaleString()}
                                </span>
                              )}
                            </div>

                            {!withdrawn && (
                              <div className="pt-2">
                                <button
                                  type="button"
                                  onClick={() => handleWithdrawConsent(record.id)}
                                  className="h-9 rounded-md border border-border bg-surface px-4 text-xs font-medium text-ink hover:border-brand"
                                >
                                  {t.citizenDashboard.referrals.withdrawButton}
                                </button>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* MY APPOINTMENTS */}
              {activeTab === 'appointments' && (
                <div className="space-y-6">
                  <div className="rounded-lg border border-border bg-card p-5 space-y-3">
                    <h2 className="font-serif text-base font-semibold text-ink">
                      {t.citizenDashboard.appointments.workflowTitle}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      {t.citizenDashboard.appointments.workflowSteps.map((step, idx) => (
                        <React.Fragment key={step}>
                          <span className="font-medium text-ink">{step}</span>
                          {idx < t.citizenDashboard.appointments.workflowSteps.length - 1 && (
                            <span aria-hidden="true">→</span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>

                  {bookingOffers.length > 0 && (
                    <section className="space-y-4">
                      <h2 className="font-serif text-xl font-semibold text-ink">
                        {language === 'fr' ? 'Propositions de rendez-vous de l’administration' : language === 'rw' ? 'Ibyifuzo by’igihe cyo kubonana biturutse ku buyobozi' : 'Appointment proposals from the administrator'}
                      </h2>
                      {bookingOffers.map((offer) => (
                        <article key={offer.id} className="rounded-lg border border-brand/30 bg-card p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-xs text-ink-muted">{requests.find((item) => item.id === offer.request_id)?.reference_number ?? offer.request_id.slice(0, 8)}</span>
                            <StatusText label={offer.status} tone={offer.status === 'Confirmed' ? 'success' : 'neutral'} />
                          </div>
                          <dl className="grid gap-3 text-sm sm:grid-cols-2">
                            <div><dt className="text-xs text-ink-muted">{language === 'fr' ? 'Prestataire' : language === 'rw' ? 'Utanga serivisi' : 'Provider'}</dt><dd className="text-ink">{offer.provider_name || (language === 'fr' ? 'Communiqué par l’administration' : language === 'rw' ? 'Azamenyeshwa n’ubuyobozi' : 'To be shared by the administrator')}</dd></div>
                            <div><dt className="text-xs text-ink-muted">{language === 'fr' ? 'Date et heure' : language === 'rw' ? 'Itariki n’isaha' : 'Date and time'}</dt><dd className="text-ink">{new Date(offer.appointment_at).toLocaleString()}</dd></div>
                            <div><dt className="text-xs text-ink-muted">{language === 'fr' ? 'Lieu' : language === 'rw' ? 'Aho bizabera' : 'Location'}</dt><dd className="text-ink">{offer.appointment_location}</dd></div>
                            <div><dt className="text-xs text-ink-muted">{language === 'fr' ? 'Prix proposé' : language === 'rw' ? 'Amafaranga asabwa' : 'Proposed price'}</dt><dd className="font-mono text-ink">{Number(offer.proposed_price).toLocaleString()} {offer.currency}</dd></div>
                          </dl>
                          {offer.citizen_message && <p className="text-sm text-ink-muted">{offer.citizen_message}</p>}
                          {offer.status === 'Offered' && (
                            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                              <button type="button" disabled={bookingDecisionBusy === offer.id} onClick={() => handleBookingDecision(offer.id, 'Accepted')} className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white disabled:opacity-50">{language === 'fr' ? 'Accepter' : language === 'rw' ? 'Emera' : 'Accept appointment'}</button>
                              <button type="button" disabled={bookingDecisionBusy === offer.id} onClick={() => handleBookingDecision(offer.id, 'Change requested')} className="h-9 rounded-md border border-border px-4 text-xs font-semibold text-ink disabled:opacity-50">{language === 'fr' ? 'Demander un changement' : language === 'rw' ? 'Saba ko bahindura' : 'Request a change'}</button>
                              <button type="button" disabled={bookingDecisionBusy === offer.id} onClick={() => handleBookingDecision(offer.id, 'Declined')} className="h-9 rounded-md border border-border px-4 text-xs font-semibold text-ink-muted disabled:opacity-50">{language === 'fr' ? 'Refuser' : language === 'rw' ? 'Hakana' : 'Decline'}</button>
                            </div>
                          )}
                          {offer.status === 'Accepted' && <p className="text-sm text-ink-muted">{language === 'fr' ? 'Vous avez accepté. L’administration doit confirmer le rendez-vous.' : language === 'rw' ? 'Wemeye. Ubuyobozi bugomba kwemeza gahunda.' : 'You accepted. The administrator must now confirm the appointment.'}</p>}
                          {offer.status === 'Confirmed' && <p className="text-sm font-medium text-brand">{language === 'fr' ? 'Votre rendez-vous est confirmé.' : language === 'rw' ? 'Gahunda yawe yemejwe.' : 'Your appointment is confirmed.'}</p>}
                          {offer.status === 'Change requested' && <p className="text-sm text-ink-muted">{language === 'fr' ? 'Votre demande de changement a été envoyée.' : language === 'rw' ? 'Gusaba guhindura gahunda byoherejwe.' : 'Your change request has been sent to the administrator.'}</p>}
                          {offer.status === 'Declined' && <p className="text-sm text-ink-muted">{language === 'fr' ? 'Vous avez refusé cette proposition.' : language === 'rw' ? 'Wanangiye iki cyifuzo.' : 'You declined this proposal.'}</p>}
                        </article>
                      ))}
                    </section>
                  )}

                  {appointmentsError && (
                    <BackendNotice
                      title={t.common.unavailableFeature}
                      body={t.citizenDashboard.appointments.backendPermissionNotice}
                    />
                  )}

                  {appointments.length === 0 ? (
                    <EmptyState
                      title={t.citizenDashboard.appointments.emptyTitle}
                      description={t.citizenDashboard.appointments.emptyBody}
                    />
                  ) : (
                    <div className="space-y-4">
                      {appointments.map((ticket) => {
                        const needsPriceDecision =
                          ticket.status === 'Awaiting citizen price approval' &&
                          ticket.price_decision === 'Pending';

                        return (
                          <article key={ticket.id} className="rounded-lg border border-border bg-card p-6 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                              <span className="font-mono text-sm font-semibold text-ink">
                                {t.citizenDashboard.appointments.ticketCodeLabel}: {ticket.ticket_code}
                              </span>
                              <StatusText
                                label={t.statuses.appointment[ticket.status] ?? ticket.status}
                                tone={appointmentStatusTone(ticket.status)}
                              />
                            </div>

                            <dl className="grid gap-3 text-sm sm:grid-cols-2">
                              <div>
                                <dt className="text-xs text-ink-muted">
                                  {t.citizenDashboard.appointments.proposedAtLabel}
                                </dt>
                                <dd className="tabular-nums text-ink">
                                  {ticket.proposed_appointment_at
                                    ? new Date(ticket.proposed_appointment_at).toLocaleString()
                                    : t.common.dateUnknown}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-xs text-ink-muted">
                                  {t.citizenDashboard.appointments.confirmedAtLabel}
                                </dt>
                                <dd className="tabular-nums text-ink">
                                  {ticket.confirmed_appointment_at
                                    ? new Date(ticket.confirmed_appointment_at).toLocaleString()
                                    : t.common.dateUnknown}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-xs text-ink-muted">
                                  {t.citizenDashboard.appointments.locationLabel}
                                </dt>
                                <dd className="text-ink">
                                  {ticket.appointment_location || t.common.dateUnknown}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-xs text-ink-muted">
                                  {t.citizenDashboard.appointments.priceLabel}
                                </dt>
                                <dd className="font-mono tabular-nums text-ink">
                                  {ticket.agreed_price !== null
                                    ? `${ticket.agreed_price.toLocaleString()} ${ticket.currency || t.common.rwfDefault}`
                                    : t.common.dateUnknown}
                                  {' · '}
                                  {t.statuses.priceDecision[ticket.price_decision] ?? ticket.price_decision}
                                </dd>
                              </div>
                            </dl>

                      
                            {ticket.status === 'Draft' && (
                              <section className="border-t border-border pt-4 space-y-3">
                                <div>
                                  <h3 className="text-sm font-semibold text-ink">
                                    {t.citizenDashboard.appointments.consentTitle}
                                  </h3>
                                  <p className="mt-1 text-sm text-ink-muted">
                                    {t.citizenDashboard.appointments.consentBody}{' '}
                                    <span className="font-semibold text-ink">
                                      {providerNameById.get(ticket.organization_id) ?? t.common.supportProviderFallback}
                                    </span>{' '}
                                    {t.citizenDashboard.appointments.consentSuffix}
                                  </p>
                                </div>
                                <label className="flex items-start gap-2 text-sm text-ink">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(consentChecks[ticket.id])}
                                    onChange={(e) => setConsentChecks((prev) => ({ ...prev, [ticket.id]: e.target.checked }))}
                                    className="mt-1 h-4 w-4 rounded border-border"
                                    disabled={consentBusyTicketId === ticket.id}
                                  />
                                  <span>{t.citizenDashboard.appointments.consentCheckboxLabel}</span>
                                </label>
                                <div className="flex flex-wrap gap-3">
                                  <button
                                    type="button"
                                    onClick={() => handleGrantReferralConsent(ticket.id)}
                                    disabled={consentBusyTicketId === ticket.id || !consentChecks[ticket.id]}
                                    className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                                  >
                                    {consentBusyTicketId === ticket.id
                                      ? t.common.loading
                                      : t.citizenDashboard.appointments.consentButton}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeclineReferralConsent(ticket.id)}
                                    disabled={consentBusyTicketId === ticket.id}
                                    className="h-9 rounded-md border border-border bg-surface px-4 text-xs font-medium text-ink hover:border-brand disabled:opacity-50"
                                  >
                                    {t.citizenDashboard.appointments.declineReferralButton}
                                  </button>
                                </div>
                              </section>
                            )}

                            {needsPriceDecision && (
                              <div className="flex flex-wrap gap-3 border-t border-border pt-4">
                                <button
                                  type="button"
                                  onClick={() => handlePriceDecision(ticket.id, 'Accepted')}
                                  className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover"
                                >
                                  {t.citizenDashboard.appointments.acceptPriceButton}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePriceDecision(ticket.id, 'Declined')}
                                  className="h-9 rounded-md border border-border bg-surface px-4 text-xs font-medium text-ink hover:border-brand"
                                >
                                  {t.citizenDashboard.appointments.declinePriceButton}
                                </button>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* NOTIFICATIONS */}
              {activeTab === 'notifications' && (
                <div className="space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    {t.citizenDashboard.notifications.title}
                  </h2>
                  {notifications.length === 0 && accountNotifications.length === 0 ? (
                    <EmptyState
                      title={t.citizenDashboard.notifications.emptyTitle}
                      description={t.citizenDashboard.notifications.emptyBody}
                    />
                  ) : (
                    <div className="space-y-3">
                      {notifications.map((n) => (
                        <article key={n.id} className="rounded-lg border border-border bg-card p-5 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                            <span>
                              {t.citizenDashboard.notifications.channelLabel}:{' '}
                              {n.channel || t.citizenDashboard.notifications.inAppChannel}
                              {' · '}
                              {n.read_at
                                ? t.citizenDashboard.notifications.readLabel
                                : t.citizenDashboard.notifications.unreadLabel}
                            </span>
                            <span className="tabular-nums">{new Date(n.created_at).toLocaleString()}</span>
                          </div>
                          <h3 className="font-serif text-base font-semibold text-ink">{n.title}</h3>
                          <p className="text-sm text-ink-muted">{n.message}</p>
                          {!n.read_at && <button type="button" disabled={markingNotificationId===n.id} onClick={()=>void markNotificationRead(n.id,'citizen')} className="mt-2 text-xs font-semibold text-brand underline disabled:opacity-50">{markReadLabel}</button>}
                        </article>
                      ))}
                      {accountNotifications.map((n) => {
                        const copy = getNotificationCopy(n.notification_type, n.title, n.message, t);
                        return (
                          <article key={n.id} className="rounded-lg border border-border bg-card p-5 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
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
                            {!n.read_at && <button type="button" disabled={markingNotificationId===n.id} onClick={()=>void markNotificationRead(n.id,'account')} className="mt-2 text-xs font-semibold text-brand underline disabled:opacity-50">{markReadLabel}</button>}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TRACKING */}
              {activeTab === 'tracking' && (
                <div className="space-y-6">
                  <div className="space-y-1">
                    <h2 className="font-serif text-xl font-semibold text-ink">
                      {t.citizenDashboard.tracking.title}
                    </h2>
                    <p className="text-sm text-ink-muted">{t.citizenDashboard.tracking.subtitle}</p>
                  </div>

                  <BackendNotice
                    title={t.citizenDashboard.tracking.title}
                    body={t.citizenDashboard.tracking.securityNotice}
                  />

                  <input
                    type="search"
                    value={trackingQuery}
                    onChange={(e) => setTrackingQuery(e.target.value)}
                    placeholder={t.citizenDashboard.tracking.filterPlaceholder}
                    className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-ink"
                  />

                  <div className="space-y-3">
                    <h3 className="font-serif text-lg font-semibold text-ink">
                      {t.citizenDashboard.tracking.requestHistoryTitle}
                    </h3>
                    {filteredRequestsHistory.length === 0 ? (
                      <p className="text-sm text-ink-muted">{t.citizenDashboard.tracking.emptyTitle}</p>
                    ) : (
                      <div className="divide-y divide-border rounded-lg border border-border bg-card">
                        {filteredRequestsHistory.map((h) => (
                          <div key={h.id} className="p-4 text-sm space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-xs text-ink">
                                {requestRefById.get(h.request_id) ?? h.request_id}
                              </span>
                              <span className="text-xs text-ink-muted tabular-nums">
                                {new Date(h.created_at).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-ink">
                              {h.old_status ? `${h.old_status} → ` : ''}
                              <strong>{h.new_status}</strong>
                            </p>
                                      </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    <h3 className="font-serif text-lg font-semibold text-ink">
                      {t.citizenDashboard.tracking.appointmentHistoryTitle}
                    </h3>
                    {filteredAppointmentHistory.length === 0 ? (
                      <p className="text-sm text-ink-muted">{t.citizenDashboard.tracking.emptyTitle}</p>
                    ) : (
                      <div className="divide-y divide-border rounded-lg border border-border bg-card">
                        {filteredAppointmentHistory.map((h) => (
                          <div key={h.id} className="p-4 text-sm space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-xs text-ink">
                                {ticketCodeById.get(h.appointment_ticket_id) ?? h.appointment_ticket_id}
                              </span>
                              <span className="text-xs text-ink-muted tabular-nums">
                                {new Date(h.created_at).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-ink">
                              {h.old_status ? `${h.old_status} → ` : ''}
                              <strong>{h.new_status}</strong>
                            </p>
                                      </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* PROFILE */}
              {activeTab === 'profile' && (
                <section className="rounded-lg border border-border bg-card p-6 space-y-5">
                  <div className="space-y-1">
                    <h2 className="font-serif text-xl font-semibold text-ink">
                      {t.citizenDashboard.profile.title}
                    </h2>
                    <p className="text-sm text-ink-muted">{t.citizenDashboard.profile.subtitle}</p>
                  </div>

                  <form onSubmit={handleUpdateProfile} className="space-y-4 max-w-lg">
                    <div>
                      <label htmlFor="prof-fullname" className="block text-xs font-medium text-ink mb-1.5">
                        {t.citizenDashboard.profile.fullNameLabel}
                      </label>
                      <input
                        id="prof-fullname"
                        type="text"
                        required
                        value={profileFullName}
                        onChange={(e) => setProfileFullName(e.target.value)}
                        className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                      />
                    </div>

                    <div>
                      <label htmlFor="prof-lang" className="block text-xs font-medium text-ink mb-1.5">
                        {t.citizenDashboard.profile.preferredLanguageLabel}
                      </label>
                      <select
                        id="prof-lang"
                        value={profileLang}
                        onChange={(e) => setProfileLang(e.target.value as LanguageCode)}
                        className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                      >
                        <option value="en">English</option>
                        <option value="rw">Kinyarwanda</option>
                        <option value="fr">Français</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="prof-district" className="block text-xs font-medium text-ink mb-1.5">
                        {t.citizenDashboard.profile.districtLabel}
                      </label>
                      <input
                        id="prof-district"
                        type="text"
                        value={profileDistrict}
                        onChange={(e) => setProfileDistrict(e.target.value)}
                        className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="h-10 rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
                    >
                      {t.citizenDashboard.profile.saveButton}
                    </button>
                  </form>
                </section>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
