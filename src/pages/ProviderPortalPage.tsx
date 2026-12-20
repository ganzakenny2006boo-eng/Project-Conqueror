import { useCallback, useEffect, useState } from 'react';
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
  type SafeServiceError,
} from '../services/supabaseService';
import { formatServiceError } from '../translations';
import type {
  AccountNotificationRow,
  AppointmentTicketRow,
  OrganizationMemberRow,
  OrganizationResponse,
  ProviderReferralDetails,
  ServiceRow,
} from '../types/database';

type ProviderTab =
  | 'overview'
  | 'referrals'
  | 'appointments'
  | 'notifications'
  | 'services'
  | 'staff'
  | 'profile';

export function ProviderPortalPage() {
  const { t } = useLanguage();
  const { user, activeProviderMembership, providerOrganization } = useAuth();

  const [activeTab, setActiveTab] = useState<ProviderTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appointmentsError, setAppointmentsError] = useState<SafeServiceError | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [appointments, setAppointments] = useState<AppointmentTicketRow[]>([]);
  const [referralDetails, setReferralDetails] = useState<Record<string, ProviderReferralDetails>>({});
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [staff, setStaff] = useState<OrganizationMemberRow[]>([]);
  const [notifications, setNotifications] = useState<AccountNotificationRow[]>([]);

  // Per-ticket organisation response state (only available to organization_admin)
  const [responseChoice, setResponseChoice] = useState<Record<string, Exclude<OrganizationResponse, 'Pending'>>>({});
  const [responseNotes, setResponseNotes] = useState<Record<string, string>>({});
  const [scheduleDates, setScheduleDates] = useState<Record<string, string>>({});
  const [scheduleLocations, setScheduleLocations] = useState<Record<string, string>>({});

  const memberRole = activeProviderMembership?.member_role ?? 'staff';
  const isOrgAdmin = memberRole === 'organization_admin';
  const roleDisplay = t.providerPortal.roles[memberRole];

  const loadProviderData = useCallback(async () => {
    if (!user || !activeProviderMembership) return;
    setLoading(true);
    setError(null);
    setAppointmentsError(null);

    const orgId = activeProviderMembership.organization_id;
    const [appRes, srvRes, staffRes, notifRes] = await Promise.all([
      fetchProviderAppointments(orgId),
      fetchProviderServices(orgId),
      isOrgAdmin
        ? fetchProviderStaffMembers(orgId)
        : Promise.resolve({ data: [activeProviderMembership], error: null }),
      fetchAccountNotifications(user.id),
    ]);

    if (appRes.error) {
      setAppointmentsError(appRes.error);
    }

    const firstError = srvRes.error || notifRes.error || (isOrgAdmin ? staffRes.error : null);
    if (firstError) {
      setError(formatServiceError(firstError, t));
    }

    setAppointments(appRes.data ?? []);
    if (isOrgAdmin && appRes.data?.length) {
      const eligible = appRes.data.filter((ticket) =>
        ['Sent to organization', 'Received by organization', 'Awaiting doctor response', 'Awaiting citizen price approval', 'Awaiting appointment confirmation', 'Confirmed'].includes(ticket.status)
      );
      const detailRows = await Promise.all(eligible.map(async (ticket) => {
        const result = await fetchProviderReferralDetails(ticket.id);
        return result.data ? [ticket.id, result.data] as const : null;
      }));
      setReferralDetails(Object.fromEntries(detailRows.filter((row): row is NonNullable<typeof row> => row !== null)));
    } else {
      setReferralDetails({});
    }
    setServices(srvRes.data ?? []);
    setStaff(staffRes.data ?? []);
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
    const date = scheduleDates[ticketId] ?? '';
    const location = (scheduleLocations[ticketId] ?? '').trim();
    if (!date || !location) {
      setError(t.common.requiredField);
      return;
    }
    setError(null);
    setActionMessage(null);
    const res = await rpcScheduleAppointment(ticketId, new Date(date).toISOString(), location);
    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }
    setActionMessage(t.common.successSaved);
    await loadProviderData();
  };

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
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-6 border-b border-border pb-5 space-y-2">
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

      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <nav aria-label={t.providerPortal.title} className="flex flex-wrap gap-1.5 lg:flex-col">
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

        <main className="lg:col-span-9 space-y-6">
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
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-lg border border-border bg-card p-4">
                      <p className="text-xs text-ink-muted">{t.providerPortal.nav.appointments}</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                        {appointments.length}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-card p-4">
                      <p className="text-xs text-ink-muted">{t.providerPortal.nav.services}</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                        {services.length}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-card p-4">
                      <p className="text-xs text-ink-muted">{t.providerPortal.nav.notifications}</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                        {notifications.length}
                      </p>
                    </div>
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
                            <div className="border-b border-border pb-4 space-y-2">
                              <p className="text-sm font-semibold text-ink">{referralDetails[ticket.id].citizen_full_name}</p>
                              <p className="text-xs text-ink-muted">
                                {referralDetails[ticket.id].request_reference}
                                {referralDetails[ticket.id].citizen_district ? ' · ' + referralDetails[ticket.id].citizen_district : ''}
                              </p>
                              <p className="text-sm leading-relaxed text-ink">{referralDetails[ticket.id].request_description}</p>
                              {referralDetails[ticket.id].service_name && (
                                <p className="text-xs text-ink-muted">{t.citizenDashboard.requests.serviceSelectLabel}: {referralDetails[ticket.id].service_name}</p>
                              )}
                              <dl className="grid gap-2 text-xs sm:grid-cols-2">
                                {(referralDetails[ticket.id].preferred_appointment_date || referralDetails[ticket.id].preferred_appointment_time) && (
                                  <div>
                                    <dt className="text-ink-muted">{t.citizenDashboard.requests.preferredDateLabel} / {t.citizenDashboard.requests.preferredTimeLabel}</dt>
                                    <dd className="text-ink">{[referralDetails[ticket.id].preferred_appointment_date, referralDetails[ticket.id].preferred_appointment_time].filter(Boolean).join(' · ')}</dd>
                                  </div>
                                )}
                                {referralDetails[ticket.id].preferred_consultation_mode && (
                                  <div>
                                    <dt className="text-ink-muted">{t.citizenDashboard.requests.consultationModeLabel}</dt>
                                    <dd className="text-ink">{referralDetails[ticket.id].preferred_consultation_mode === 'in_person' ? t.citizenDashboard.requests.inPersonOption : referralDetails[ticket.id].preferred_consultation_mode === 'online' ? t.citizenDashboard.requests.onlineOption : t.citizenDashboard.requests.eitherOption}</dd>
                                  </div>
                                )}
                                {referralDetails[ticket.id].preferred_location && (
                                  <div>
                                    <dt className="text-ink-muted">{t.citizenDashboard.requests.preferredLocationLabel}</dt>
                                    <dd className="text-ink">{referralDetails[ticket.id].preferred_location}</dd>
                                  </div>
                                )}
                                {referralDetails[ticket.id].affordability_note && (
                                  <div className="sm:col-span-2">
                                    <dt className="text-ink-muted">{t.citizenDashboard.requests.affordabilityNoteLabel}</dt>
                                    <dd className="text-ink">{referralDetails[ticket.id].affordability_note}</dd>
                                  </div>
                                )}
                              </dl>
                            </div>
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
                          {isOrgAdmin ? (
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
                          ) : (
                            <p className="border-t border-border pt-3 text-xs leading-relaxed text-ink-muted">
                              {t.providerPortal.limitedRoleReadOnlyNotice}
                            </p>
                          )}

                          {isOrgAdmin && ticket.status === 'Awaiting appointment confirmation' && ticket.price_decision === 'Accepted' && ticket.organization_response === 'Approved' && (
                            <div className="border-t border-border pt-4 max-w-md space-y-2">
                              <p className="text-sm font-semibold text-ink">{t.providerPortal.scheduleForm.notice}</p>
                              <label className="block text-xs font-medium text-ink" htmlFor={'schedule-date-' + ticket.id}>
                                {t.providerPortal.scheduleForm.dateLabel}
                              </label>
                              <input
                                id={'schedule-date-' + ticket.id}
                                type="datetime-local"
                                min={new Date().toISOString().slice(0, 16)}
                                value={scheduleDates[ticket.id] ?? ''}
                                onChange={(e) => setScheduleDates((prev) => ({ ...prev, [ticket.id]: e.target.value }))}
                                className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                              />
                              <label className="block text-xs font-medium text-ink" htmlFor={'schedule-location-' + ticket.id}>
                                {t.providerPortal.scheduleForm.locationLabel}
                              </label>
                              <input
                                id={'schedule-location-' + ticket.id}
                                type="text"
                                value={scheduleLocations[ticket.id] ?? ''}
                                onChange={(e) => setScheduleLocations((prev) => ({ ...prev, [ticket.id]: e.target.value }))}
                                className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink"
                              />
                              <button
                                type="button"
                                onClick={() => handleScheduleAppointment(ticket.id)}
                                className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover"
                              >
                                {t.providerPortal.scheduleForm.submitButton}
                              </button>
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
                    {t.providerPortal.nav.notifications}
                  </h2>
                  {notifications.length === 0 ? (
                    <EmptyState
                      title={t.providerPortal.emptyNotifications}
                      description={t.providerPortal.unifiedNotice}
                    />
                  ) : (
                    <div className="space-y-3">
                      {notifications.map((n) => (
                        <article key={n.id} className="rounded-lg border border-border bg-card p-5 space-y-1.5">
                          <div className="flex justify-between text-xs text-ink-muted">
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

              {activeTab === 'services' && (
                <div className="space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    {t.providerPortal.nav.services}
                  </h2>
                  {services.length === 0 ? (
                    <EmptyState
                      title={t.providerPortal.emptyServices}
                      description={t.servicesPage.noFeesNotice}
                    />
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                      {services.map((s) => (
                        <article key={s.id} className="rounded-lg border border-border bg-card p-5 space-y-2">
                          <div className="flex items-center justify-between text-xs text-ink-muted">
                            <span>{s.category || t.servicesPage.categoryLabel}</span>
                            <StatusText
                              label={s.active ? t.common.activeLabel : t.common.inactiveLabel}
                              tone={s.active ? 'success' : 'neutral'}
                            />
                          </div>
                          <h3 className="font-serif text-lg font-semibold text-ink">{s.name}</h3>
                          {s.description && <p className="text-sm text-ink-muted">{s.description}</p>}
                          {s.location && <p className="text-xs text-ink-muted">{s.location}</p>}
                        </article>
                      ))}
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
