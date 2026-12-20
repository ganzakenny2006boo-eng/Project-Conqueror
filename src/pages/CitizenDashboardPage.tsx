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
  fetchActivePublicServices,
  fetchActiveSupportCategories,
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
  withdrawCitizenConsent,
} from '../services/supabaseService';
import { formatServiceError, normalizeLanguage } from '../translations';
import type {
  AccountNotificationRow,
  AppointmentTicketHistoryRow,
  AppointmentTicketRow,
  ConsentRecordRow,
  LanguageCode,
  NotificationRow,
  OrganizationRow,
  PublicServiceWithProvider,
  RequestRow,
  RequestStatusHistoryRow,
  SupportCategoryRow,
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
  const { t, language, setLanguage } = useLanguage();
  const { user, citizenProfile, refreshAccountRole } = useAuth();

  const [activeTab, setActiveTab] = useState<CitizenTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appointmentsError, setAppointmentsError] = useState<SafeServiceError | null>(null);
  const [withdrawError, setWithdrawError] = useState<SafeServiceError | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [consents, setConsents] = useState<ConsentRecordRow[]>([]);
  const [appointments, setAppointments] = useState<AppointmentTicketRow[]>([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [accountNotifications, setAccountNotifications] = useState<AccountNotificationRow[]>([]);
  const [requestHistory, setRequestHistory] = useState<RequestStatusHistoryRow[]>([]);
  const [appointmentHistory, setAppointmentHistory] = useState<AppointmentTicketHistoryRow[]>([]);
  const [providers, setProviders] = useState<OrganizationRow[]>([]);
  const [services, setServices] = useState<PublicServiceWithProvider[]>([]);
  const [supportCategories, setSupportCategories] = useState<SupportCategoryRow[]>([]);

  // New request form
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedSupportCategoryId, setSelectedSupportCategoryId] = useState<string>('');
  const [requestDescription, setRequestDescription] = useState('');
  const [preferredAppointmentDate, setPreferredAppointmentDate] = useState('');
  const [preferredAppointmentTime, setPreferredAppointmentTime] = useState('');
  const [preferredConsultationMode, setPreferredConsultationMode] = useState<'in_person' | 'online' | 'either' | ''>('');
  const [preferredLocation, setPreferredLocation] = useState('');
  const [affordabilityNote, setAffordabilityNote] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);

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

    const [reqRes, conRes, appRes, notifRes, accNotifRes, provRes, srvRes, categoryRes] = await Promise.all([
      fetchCitizenRequests(citizenProfile.id),
      fetchCitizenConsentRecords(citizenProfile.id),
      fetchCitizenAppointments(citizenProfile.id),
      fetchCitizenNotifications(citizenProfile.id),
      fetchAccountNotifications(user.id),
      fetchVerifiedProviders(),
      fetchActivePublicServices(),
      fetchActiveSupportCategories(),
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
      categoryRes.error;
    if (firstError) setError(formatServiceError(firstError, t));

    const reqRows = reqRes.data ?? [];
    const appRows = appRes.data ?? [];
    setRequests(reqRows);
    setConsents(conRes.data ?? []);
    setAppointments(appRows);
    setNotifications(notifRes.data ?? []);
    setAccountNotifications(accNotifRes.data ?? []);
    setProviders(provRes.data ?? []);
    setServices(srvRes.data ?? []);
    setSupportCategories(categoryRes.data ?? []);

    const [reqHistRes, appHistRes] = await Promise.all([
      fetchRequestHistory(reqRows.map((r) => r.id)),
      fetchAppointmentHistory(appRows.map((a) => a.id)),
    ]);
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

    if (!selectedSupportCategoryId) {
      setError(t.citizenDashboard.requests.categoryRequired);
      return;
    }

    if (!requestDescription.trim()) {
      setError(t.common.requiredField);
      return;
    }

    setSubmittingRequest(true);
    const res = await createCitizenRequest({
      citizen_id: citizenProfile.id,
      service_id: selectedServiceId || null,
      support_category_id: selectedSupportCategoryId,
      reference_number: generateReferenceNumber(),
      description: requestDescription.trim(),
      preferred_appointment_date: preferredAppointmentDate || null,
      preferred_appointment_time: preferredAppointmentTime || null,
      preferred_consultation_mode: preferredConsultationMode || null,
      preferred_location: preferredLocation.trim() || null,
      affordability_note: affordabilityNote.trim() || null,
    });
    setSubmittingRequest(false);

    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }

    setRequestDescription('');
    setSelectedServiceId('');
    setSelectedSupportCategoryId('');
    setPreferredAppointmentDate('');
    setPreferredAppointmentTime('');
    setPreferredConsultationMode('');
    setPreferredLocation('');
    setAffordabilityNote('');
    setActionMessage(t.citizenDashboard.requests.createdSuccess);
    await loadDashboardData();
  };

  const handleWithdrawConsent = async (consentId: string) => {
    if (!citizenProfile) return;
    setError(null);
    setWithdrawError(null);
    setActionMessage(null);
    const res = await withdrawCitizenConsent(consentId, citizenProfile.id);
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

  const handleReferralConsent = async (ticketId: string, decision: 'grant' | 'decline') => {
    setError(null);
    setActionMessage(null);
    const res = decision === 'grant'
      ? await rpcGrantReferralConsent(ticketId, language)
      : await rpcDeclineReferralConsent(ticketId);
    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }
    setActionMessage(t.common.successSaved);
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
                        {notifications.length + accountNotifications.length}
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
                      onClick={() => setActiveTab('find_support')}
                      className="h-10 rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover whitespace-nowrap shrink-0"
                    >
                      {t.citizenDashboard.nav.findSupport}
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
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {/* FIND SUPPORT */}
              {activeTab === 'find_support' && (
                <div className="space-y-6">
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    {t.providersPage.title}
                  </h2>
                  {providers.length === 0 ? (
                    <EmptyState
                      title={t.providersPage.emptyTitle}
                      description={t.providersPage.emptyBody}
                    />
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                      {providers.map((p) => (
                        <article key={p.id} className="rounded-lg border border-border bg-card p-5 space-y-2">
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

                  <h3 className="font-serif text-xl font-semibold text-ink pt-2">
                    {t.servicesPage.title}
                  </h3>
                  {services.length === 0 ? (
                    <EmptyState
                      title={t.servicesPage.emptyTitle}
                      description={t.servicesPage.emptyBody}
                    />
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                      {services.map((s) => (
                        <article key={s.id} className="rounded-lg border border-border bg-card p-5 space-y-3">
                          <div className="space-y-1">
                            <h4 className="font-serif text-base font-semibold text-ink">{s.name}</h4>
                            {s.organization?.name && (
                              <p className="text-xs text-ink-muted">{s.organization.name}</p>
                            )}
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
                        <label htmlFor="req-support-category" className="block text-xs font-medium text-ink mb-1.5">
                          {t.citizenDashboard.requests.supportCategoryLabel}
                        </label>
                        <select
                          id="req-support-category"
                          required
                          value={selectedSupportCategoryId}
                          onChange={(e) => setSelectedSupportCategoryId(e.target.value)}
                          className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                        >
                          <option value="">{t.citizenDashboard.requests.supportCategoryPlaceholder}</option>
                          {supportCategories.map((category) => (
                            <option key={category.id} value={category.id}>
                              {language === 'rw' ? category.name_rw : language === 'fr' ? category.name_fr : category.name_en}
                            </option>
                          ))}
                        </select>
                        <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                          {t.citizenDashboard.requests.categoryHelp}
                        </p>
                      </div>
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
                          <label htmlFor="req-date" className="block text-xs font-medium text-ink mb-1.5">
                            {t.citizenDashboard.requests.preferredDateLabel}
                          </label>
                          <input
                            id="req-date"
                            type="date"
                            min={new Date().toISOString().slice(0, 10)}
                            value={preferredAppointmentDate}
                            onChange={(e) => setPreferredAppointmentDate(e.target.value)}
                            className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                          />
                        </div>
                        <div>
                          <label htmlFor="req-time" className="block text-xs font-medium text-ink mb-1.5">
                            {t.citizenDashboard.requests.preferredTimeLabel}
                          </label>
                          <input
                            id="req-time"
                            type="time"
                            value={preferredAppointmentTime}
                            onChange={(e) => setPreferredAppointmentTime(e.target.value)}
                            className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                          />
                        </div>
                        <div>
                          <label htmlFor="req-mode" className="block text-xs font-medium text-ink mb-1.5">
                            {t.citizenDashboard.requests.consultationModeLabel}
                          </label>
                          <select
                            id="req-mode"
                            value={preferredConsultationMode}
                            onChange={(e) => setPreferredConsultationMode(e.target.value as typeof preferredConsultationMode)}
                            className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                          >
                            <option value="">{t.citizenDashboard.requests.noPreferenceOption}</option>
                            <option value="in_person">{t.citizenDashboard.requests.inPersonOption}</option>
                            <option value="online">{t.citizenDashboard.requests.onlineOption}</option>
                            <option value="either">{t.citizenDashboard.requests.eitherOption}</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="req-location" className="block text-xs font-medium text-ink mb-1.5">
                            {t.citizenDashboard.requests.preferredLocationLabel}
                          </label>
                          <input
                            id="req-location"
                            type="text"
                            value={preferredLocation}
                            onChange={(e) => setPreferredLocation(e.target.value)}
                            placeholder={t.citizenDashboard.requests.preferredLocationPlaceholder}
                            className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label htmlFor="req-affordability" className="block text-xs font-medium text-ink mb-1.5">
                            {t.citizenDashboard.requests.affordabilityNoteLabel}
                          </label>
                          <textarea
                            id="req-affordability"
                            rows={2}
                            value={affordabilityNote}
                            onChange={(e) => setAffordabilityNote(e.target.value)}
                            placeholder={t.citizenDashboard.requests.affordabilityNotePlaceholder}
                            className="w-full rounded-md border border-border bg-surface p-3 text-sm text-ink"
                          />
                        </div>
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
                              <div className="border-t border-border pt-4 space-y-3">
                                <p className="text-sm font-semibold text-ink">
                                  {t.citizenDashboard.referrals.consentPrompt}
                                </p>
                                {ticket.organization_name && (
                                  <p className="text-sm text-ink-muted">{t.citizenDashboard.referrals.providerLabel}: {ticket.organization_name}</p>
                                )}
                                <p className="text-xs leading-relaxed text-ink-muted">
                                  {t.citizenDashboard.referrals.consentDetails}
                                </p>
                                <div className="flex flex-wrap gap-3">
                                  <button
                                    type="button"
                                    onClick={() => handleReferralConsent(ticket.id, 'grant')}
                                    className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover"
                                  >
                                    {t.citizenDashboard.referrals.grantConsentButton}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleReferralConsent(ticket.id, 'decline')}
                                    className="h-9 rounded-md border border-border bg-surface px-4 text-xs font-medium text-ink hover:border-brand"
                                  >
                                    {t.citizenDashboard.referrals.declineConsentButton}
                                  </button>
                                </div>
                              </div>
                            )}

                            {ticket.organization_response_notes && (
                              <p className="text-xs leading-relaxed text-ink-muted border-t border-border pt-3">
                                {ticket.organization_response_notes}
                              </p>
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
                        </article>
                      ))}
                      {accountNotifications.map((n) => (
                        <article key={n.id} className="rounded-lg border border-border bg-card p-5 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                            <span>
                              {n.notification_type || n.channel || t.citizenDashboard.notifications.accountChannel}
                              {' · '}
                              {n.read_at
                                ? t.citizenDashboard.notifications.readLabel
                                : t.citizenDashboard.notifications.unreadLabel}
                            </span>
                            <span className="tabular-nums">{new Date(n.created_at).toLocaleString()}</span>
                          </div>
                          <h3 className="font-serif text-base font-semibold text-ink">{n.title}</h3>
                          <p className="text-sm text-ink-muted">{n.message}</p>
                        </article>
                      ))}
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
                            {h.notes && <p className="text-xs text-ink-muted">{h.notes}</p>}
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
                            {h.notes && <p className="text-xs text-ink-muted">{h.notes}</p>}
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
