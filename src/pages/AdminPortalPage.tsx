import { useCallback, useEffect, useState } from 'react';
import { BackendNotice } from '../components/BackendNotice';
import { ProviderApplicationsPanel } from '../components/ProviderApplicationsPanel';
import { BrandEmblem } from '../components/BrandMark';
import { appointmentStatusTone, ErrorBanner, StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  fetchAdminAppointmentTickets,
  fetchAdminAuditLogs,
  fetchAdminOrganizations,
  fetchAdminRequests,
  fetchAdminServices,
  rpcConfirmAppointment,
  rpcCreateAppointmentTicket,
  rpcProposeAppointmentPrice,
  rpcSendAppointmentToOrganization,
  type SafeServiceError,
} from '../services/supabaseService';
import { formatServiceError } from '../translations';
import type {
  AppointmentTicketRow,
  AuditLogRow,
  OrganizationRow,
  RequestRow,
  ServiceRow,
} from '../types/database';

type AdminTab = 'overview' | 'providerApplications' | 'providers' | 'services' | 'requests' | 'appointments' | 'audit';

export function AdminPortalPage() {
  const { t } = useLanguage();
  const { adminRole } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appointmentsError, setAppointmentsError] = useState<SafeServiceError | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [organizations, setOrganizations] = useState<OrganizationRow[]>([]);
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [appointments, setAppointments] = useState<AppointmentTicketRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [auditError, setAuditError] = useState<SafeServiceError | null>(null);

  // Super Admin appointment controls state
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>({});
  const [confirmDates, setConfirmDates] = useState<Record<string, string>>({});
  const [confirmLocations, setConfirmLocations] = useState<Record<string, string>>({});
  const [providerChoices, setProviderChoices] = useState<Record<string, string>>({});

  const isSuperAdmin = adminRole === 'super_admin';
  const isAuditor = adminRole === 'auditor';
  const applicationTabLabel = t.meta.languageName === 'Français' ? 'Candidatures' : t.meta.languageName === 'Ikinyarwanda' ? 'Ubusabe' : 'Applications';

  const loadAdminData = useCallback(async () => {
    if (!adminRole) return;
    setLoading(true);
    setError(null);
    setAppointmentsError(null);
    setAuditError(null);

    const canReadOversightData = isSuperAdmin || isAuditor;
    const [orgRes, srvRes, reqRes, appRes] = await Promise.all([
      fetchAdminOrganizations(),
      canReadOversightData
        ? fetchAdminServices()
        : Promise.resolve({ data: [], error: null }),
      fetchAdminRequests(),
      fetchAdminAppointmentTickets(),
    ]);

    if (appRes.error) {
      setAppointmentsError(appRes.error);
    }

    const firstError = orgRes.error || srvRes.error || reqRes.error;
    if (firstError) setError(formatServiceError(firstError, t));

    setOrganizations(orgRes.data ?? []);
    setServices(srvRes.data ?? []);
    setRequests(reqRes.data ?? []);
    setAppointments(appRes.data ?? []);

    if (adminRole === 'super_admin' || adminRole === 'auditor') {
      const logRes = await fetchAdminAuditLogs();
      if (logRes.error) setAuditError(logRes.error);
      setAuditLogs(logRes.data ?? []);
    }

    setLoading(false);
  }, [adminRole, isSuperAdmin, isAuditor, t]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleCreateReferralTicket = async (requestId: string) => {
    if (isAuditor) return;
    const organizationId = providerChoices[requestId];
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
    setActionMessage(t.adminPortal.requestActions.ticketCreated);
    await loadAdminData();
  };

  const handleSendToOrganization = async (ticketId: string) => {
    if (isAuditor) return;
    setError(null);
    setActionMessage(null);
    const res = await rpcSendAppointmentToOrganization(ticketId);
    if (res.error) {
      setError(formatServiceError(res.error, t));
      return;
    }
    setActionMessage(t.common.successSaved);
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

  const handleConfirmAppointment = async (ticketId: string) => {
    if (!isSuperAdmin) return;
    setError(null);
    setActionMessage(null);
    const dt = confirmDates[ticketId] ?? '';
    const loc = confirmLocations[ticketId] ?? '';
    if (!dt || !loc.trim()) {
      setError(t.common.requiredField);
      return;
    }
    const res = await rpcConfirmAppointment(ticketId, new Date(dt).toISOString(), loc.trim());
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
    { id: 'providerApplications', label: applicationTabLabel, visible: adminRole === 'super_admin' || adminRole === 'coordinator' },
    { id: 'providers', label: t.adminPortal.nav.providers, visible: canSeeProvidersAndServices },
    { id: 'services', label: t.adminPortal.nav.services, visible: canSeeProvidersAndServices },
    { id: 'requests', label: t.adminPortal.nav.requests, visible: true },
    { id: 'appointments', label: t.adminPortal.nav.appointments, visible: true },
    { id: 'audit', label: t.adminPortal.nav.audit, visible: canSeeAudit },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-6 border-b border-border pb-5 space-y-2">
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
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <nav aria-label={t.adminPortal.title} className="flex flex-wrap gap-1.5 lg:flex-col">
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

        <main className="lg:col-span-9 space-y-6">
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
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-lg border border-border bg-card p-4">
                      <p className="text-xs text-ink-muted">{t.adminPortal.nav.providers}</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                        {organizations.length}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-card p-4">
                      <p className="text-xs text-ink-muted">{t.adminPortal.nav.services}</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                        {services.length}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-card p-4">
                      <p className="text-xs text-ink-muted">{t.adminPortal.nav.requests}</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                        {requests.length}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-card p-4">
                      <p className="text-xs text-ink-muted">{t.adminPortal.nav.appointments}</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                        {appointments.length}
                      </p>
                    </div>
                  </div>

                  <BackendNotice
                    title={t.adminPortal.title}
                    body={t.adminPortal.subtitle}
                  />
                </div>
              )}

              {activeTab === 'providerApplications' && (adminRole === 'super_admin' || adminRole === 'coordinator') && <ProviderApplicationsPanel />}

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
                      {requests.map((req) => (
                        <div key={req.id} className="p-4 space-y-1 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-xs text-ink">{req.reference_number}</span>
                            <StatusText label={req.status} tone="neutral" />
                          </div>
                          <p className="text-xs text-ink-muted">{req.description}</p>
                          {(req.preferred_appointment_date || req.preferred_appointment_time || req.preferred_consultation_mode || req.preferred_location || req.affordability_note) && (
                            <dl className="grid gap-2 border-t border-border pt-3 text-xs sm:grid-cols-2">
                              {(req.preferred_appointment_date || req.preferred_appointment_time) && (
                                <div>
                                  <dt className="text-ink-muted">{t.citizenDashboard.requests.preferredDateLabel} / {t.citizenDashboard.requests.preferredTimeLabel}</dt>
                                  <dd className="text-ink">{[req.preferred_appointment_date, req.preferred_appointment_time].filter(Boolean).join(' · ')}</dd>
                                </div>
                              )}
                              {req.preferred_consultation_mode && (
                                <div>
                                  <dt className="text-ink-muted">{t.citizenDashboard.requests.consultationModeLabel}</dt>
                                  <dd className="text-ink">{req.preferred_consultation_mode === 'in_person' ? t.citizenDashboard.requests.inPersonOption : req.preferred_consultation_mode === 'online' ? t.citizenDashboard.requests.onlineOption : t.citizenDashboard.requests.eitherOption}</dd>
                                </div>
                              )}
                              {req.preferred_location && (
                                <div>
                                  <dt className="text-ink-muted">{t.citizenDashboard.requests.preferredLocationLabel}</dt>
                                  <dd className="text-ink">{req.preferred_location}</dd>
                                </div>
                              )}
                              {req.affordability_note && (
                                <div className="sm:col-span-2">
                                  <dt className="text-ink-muted">{t.citizenDashboard.requests.affordabilityNoteLabel}</dt>
                                  <dd className="text-ink">{req.affordability_note}</dd>
                                </div>
                              )}
                            </dl>
                          )}
                          {!isAuditor && (
                            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                              <label className="sr-only" htmlFor={"provider-for-" + req.id}>
                                {t.adminPortal.requestActions.providerLabel}
                              </label>
                              <select
                                id={"provider-for-" + req.id}
                                value={providerChoices[req.id] ?? ""}
                                onChange={(e) => setProviderChoices((prev) => ({ ...prev, [req.id]: e.target.value }))}
                                className="h-9 min-w-0 flex-1 rounded-md border border-border bg-surface px-3 text-sm text-ink"
                              >
                                <option value="">{t.adminPortal.requestActions.selectProviderPlaceholder}</option>
                                {organizations.filter((org) => org.verified).map((org) => (
                                  <option key={org.id} value={org.id}>{org.name}</option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={!organizations.some((org) => org.verified)}
                                onClick={() => handleCreateReferralTicket(req.id)}
                                className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {t.adminPortal.requestActions.createReferralButton}
                              </button>
                            </div>
                          )}
                          {organizations.every((org) => !org.verified) && !isAuditor && (
                            <p className="text-xs text-ink-muted">{t.adminPortal.requestActions.noVerifiedProvidersNotice}</p>
                          )}
                        </div>
                      ))}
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

                          {!isAuditor && ticket.status === 'Draft' && (
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() => handleSendToOrganization(ticket.id)}
                                className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover"
                              >
                                {t.adminPortal.sendToOrgButton}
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

                              <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
                                <div>
                                  <label className="block text-xs font-medium text-ink mb-1">
                                    {t.adminPortal.appointmentActions.confirmDateLabel}
                                  </label>
                                  <input
                                    type="datetime-local"
                                    value={confirmDates[ticket.id] ?? ''}
                                    onChange={(e) =>
                                      setConfirmDates((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                                    }
                                    className="h-9 w-full rounded-md border border-border bg-surface px-3 text-xs text-ink"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-ink mb-1">
                                    {t.adminPortal.appointmentActions.confirmLocationLabel}
                                  </label>
                                  <input
                                    type="text"
                                    value={confirmLocations[ticket.id] ?? ''}
                                    onChange={(e) =>
                                      setConfirmLocations((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                                    }
                                    className="h-9 w-full rounded-md border border-border bg-surface px-3 text-xs text-ink"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleConfirmAppointment(ticket.id)}
                                  className="h-9 rounded-md bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover"
                                >
                                  {t.adminPortal.appointmentActions.submitConfirm}
                                </button>
                              </div>
                            </div>
                          )}
                        </article>
                      ))}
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
