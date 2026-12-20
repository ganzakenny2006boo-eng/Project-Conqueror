import { getSupabaseClient } from '../lib/supabaseClient';
import type {
  AccountNotificationRow,
  AdminMemberRow,
  AdminRole,
  AppointmentTicketHistoryRow,
  AppointmentTicketRow,
  AuditLogRow,
  CitizenRow,
  ConsentRecordRow,
  NotificationRow,
  OrganizationMemberRow,
  OrganizationResponse,
  OrganizationRow,
  PriceDecision,
  PublicServiceWithProvider,
  ProviderReferralDetails,
  RequestRow,
  RequestStatusHistoryRow,
  ServiceRow,
  SupportCategoryRow,
} from '../types/database';

export type SafeServiceError = 'live_disabled' | 'permission_denied' | 'unavailable';

export interface ServiceResult<T> {
  data: T | null;
  error: SafeServiceError | null;
  liveDisabled?: boolean;
}

function disabledResult<T>(): ServiceResult<T> {
  return {
    data: null,
    error: 'live_disabled',
    liveDisabled: true,
  };
}

function classifySupabaseError(error: { code?: string; message?: string }): SafeServiceError {
  const code = (error.code ?? '').toLowerCase();
  const msg = (error.message ?? '').toLowerCase();
  if (
    code === '42501' ||
    code === 'pgrst301' ||
    msg.includes('permission denied') ||
    msg.includes('row-level security') ||
    msg.includes('not authorized') ||
    msg.includes('not allowed')
  ) {
    return 'permission_denied';
  }
  return 'unavailable';
}

export async function fetchVerifiedProviders(): Promise<ServiceResult<OrganizationRow[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: null, liveDisabled: true };
  }

  const { data, error } = await client
    .from('organizations')
    .select('id, name, description, email, phone, website, address, verified, created_at, provider_type')
    .eq('verified', true)
    .order('name', { ascending: true });

  if (error) {
    return { data: null, error: classifySupabaseError(error) };
  }
  return { data: (data ?? []) as OrganizationRow[], error: null };
}

export async function fetchActiveSupportCategories(): Promise<ServiceResult<SupportCategoryRow[]>> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: null, liveDisabled: true };

  const { data, error } = await client
    .from('support_categories')
    .select('id, code, name_en, name_rw, name_fr, description_en, description_rw, description_fr, display_order, active, created_at')
    .eq('active', true)
    .order('display_order', { ascending: true });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as SupportCategoryRow[], error: null };
}

export async function fetchActivePublicServices(): Promise<ServiceResult<PublicServiceWithProvider[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: null, liveDisabled: true };
  }

  const { data, error } = await client
    .from('services')
    .select(
      'id, organization_id, name, description, category, location, active, created_at, organizations!inner(id, name, provider_type, verified, address)'
    )
    .eq('active', true)
    .eq('organizations.verified', true)
    .order('name', { ascending: true });

  if (error) {
    return { data: null, error: classifySupabaseError(error) };
  }

  const mapped: PublicServiceWithProvider[] = (data ?? []).map((row: Record<string, unknown>) => ({
    id: String(row.id),
    organization_id: String(row.organization_id),
    name: String(row.name),
    description: row.description ? String(row.description) : null,
    category: row.category ? String(row.category) : null,
    location: row.location ? String(row.location) : null,
    active: Boolean(row.active),
    created_at: String(row.created_at),
    organization: (row.organizations as PublicServiceWithProvider['organization']) ?? null,
  }));

  return { data: mapped, error: null };
}

export async function fetchCitizenProfile(userId: string): Promise<ServiceResult<CitizenRow>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('citizens')
    .select('id, full_name, preferred_language, district, created_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data as CitizenRow | null) ?? null, error: null };
}

export async function createCitizenProfile(payload: {
  id: string;
  full_name: string;
  preferred_language: string;
  district?: string | null;
}): Promise<ServiceResult<CitizenRow>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('citizens')
    .insert({
      id: payload.id,
      full_name: payload.full_name.trim(),
      preferred_language: payload.preferred_language || 'en',
      district: payload.district?.trim() || null,
    })
    .select('id, full_name, preferred_language, district, created_at')
    .single();

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: data as CitizenRow, error: null };
}

export async function updateCitizenProfile(
  userId: string,
  payload: { full_name: string; preferred_language: string; district: string | null }
): Promise<ServiceResult<CitizenRow>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('citizens')
    .update({
      full_name: payload.full_name.trim(),
      preferred_language: payload.preferred_language,
      district: payload.district?.trim() || null,
    })
    .eq('id', userId)
    .select('id, full_name, preferred_language, district, created_at')
    .single();

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: data as CitizenRow, error: null };
}

export async function fetchCitizenRequests(citizenId: string): Promise<ServiceResult<RequestRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('requests')
    .select('id, citizen_id, service_id, support_category_id, reference_number, description, status, preferred_appointment_date, preferred_appointment_time, preferred_consultation_mode, preferred_location, affordability_note, created_at, updated_at')
    .eq('citizen_id', citizenId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as RequestRow[], error: null };
}

export async function createCitizenRequest(payload: {
  citizen_id: string;
  service_id: string | null;
  support_category_id?: string | null;
  reference_number: string;
  description: string;
  preferred_appointment_date?: string | null;
  preferred_appointment_time?: string | null;
  preferred_consultation_mode?: 'in_person' | 'online' | 'either' | null;
  preferred_location?: string | null;
  affordability_note?: string | null;
}): Promise<ServiceResult<RequestRow>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('requests')
    .insert({
      citizen_id: payload.citizen_id,
      service_id: payload.service_id || null,
      support_category_id: payload.support_category_id || null,
      reference_number: payload.reference_number,
      description: payload.description.trim(),
      preferred_appointment_date: payload.preferred_appointment_date || null,
      preferred_appointment_time: payload.preferred_appointment_time || null,
      preferred_consultation_mode: payload.preferred_consultation_mode || null,
      preferred_location: payload.preferred_location?.trim() || null,
      affordability_note: payload.affordability_note?.trim() || null,
      status: 'Pending',
    })
    .select('id, citizen_id, service_id, support_category_id, reference_number, description, status, preferred_appointment_date, preferred_appointment_time, preferred_consultation_mode, preferred_location, affordability_note, created_at, updated_at')
    .single();

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: data as RequestRow, error: null };
}

export async function fetchCitizenConsentRecords(citizenId: string): Promise<ServiceResult<ConsentRecordRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('consent_records')
    .select('id, citizen_id, request_id, organization_id, consent_given, consent_text, consented_at, withdrawn_at, created_at')
    .eq('citizen_id', citizenId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as ConsentRecordRow[], error: null };
}

export async function withdrawCitizenConsent(
  consentId: string,
  citizenId: string
): Promise<ServiceResult<ConsentRecordRow>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  // Use the transactional SECURITY DEFINER RPC so withdrawal also cancels
  // active referrals, blocks provider access, notifies relevant parties,
  // and writes the audit/history records atomically.
  const { error: withdrawalError } = await client.rpc('withdraw_referral_consent', {
    p_consent_id: consentId,
  });

  if (withdrawalError) {
    return { data: null, error: classifySupabaseError(withdrawalError) };
  }

  const { data, error } = await client
    .from('consent_records')
    .select('id, citizen_id, request_id, organization_id, consent_given, consent_text, consented_at, withdrawn_at, created_at')
    .eq('id', consentId)
    .eq('citizen_id', citizenId)
    .single();

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: data as ConsentRecordRow, error: null };
}

export async function fetchCitizenNotifications(citizenId: string): Promise<ServiceResult<NotificationRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('notifications')
    .select('id, citizen_id, request_id, title, message, channel, sent_at, read_at, created_at')
    .eq('citizen_id', citizenId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as NotificationRow[], error: null };
}

export async function fetchAccountNotifications(userId: string): Promise<ServiceResult<AccountNotificationRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('account_notifications')
    .select(
      'id, recipient_user_id, appointment_ticket_id, request_id, notification_type, title, message, channel, delivery_status, read_at, sent_at, created_at'
    )
    .eq('recipient_user_id', userId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as AccountNotificationRow[], error: null };
}

export async function fetchCitizenAppointments(citizenId: string): Promise<ServiceResult<AppointmentTicketRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('appointment_tickets')
    .select(
      'id, ticket_code, citizen_id, request_id, organization_id, created_by, proposed_appointment_at, confirmed_appointment_at, appointment_location, agreed_price, currency, price_decision, doctor_response, status, organization_response_notes, created_at, updated_at, organization_response, organizations(name)'
    )
    .eq('citizen_id', citizenId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifySupabaseError(error) };
  const mapped = (data ?? []).map((row: Record<string, unknown>) => ({
    ...row,
    organization_name: (row.organizations as { name?: string } | null)?.name ?? null,
  })) as AppointmentTicketRow[];
  return { data: mapped, error: null };
}

export async function fetchRequestHistory(requestIds: string[]): Promise<ServiceResult<RequestStatusHistoryRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();
  if (requestIds.length === 0) return { data: [], error: null };

  const { data, error } = await client
    .from('request_status_history')
    .select('id, request_id, old_status, new_status, changed_by, notes, created_at')
    .in('request_id', requestIds)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as RequestStatusHistoryRow[], error: null };
}

export async function fetchAppointmentHistory(
  ticketIds: string[]
): Promise<ServiceResult<AppointmentTicketHistoryRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();
  if (ticketIds.length === 0) return { data: [], error: null };

  const { data, error } = await client
    .from('appointment_ticket_history')
    .select('id, appointment_ticket_id, old_status, new_status, changed_by, notes, created_at')
    .in('appointment_ticket_id', ticketIds)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as AppointmentTicketHistoryRow[], error: null };
}

export async function fetchProviderMemberships(userId: string): Promise<ServiceResult<OrganizationMemberRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('organization_members')
    .select('id, organization_id, user_id, member_role, active, created_at')
    .eq('user_id', userId)
    .eq('active', true);

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as OrganizationMemberRow[], error: null };
}

export async function fetchProviderOrganization(organizationId: string): Promise<ServiceResult<OrganizationRow>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('organizations')
    .select('id, name, description, email, phone, website, address, verified, created_at, provider_type')
    .eq('id', organizationId)
    .maybeSingle();

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data as OrganizationRow | null) ?? null, error: null };
}

export async function fetchProviderServices(organizationId: string): Promise<ServiceResult<ServiceRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('services')
    .select('id, organization_id, name, description, category, location, active, created_at')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as ServiceRow[], error: null };
}

export async function fetchProviderAppointments(
  organizationId: string
): Promise<ServiceResult<AppointmentTicketRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('appointment_tickets')
    .select(
      'id, ticket_code, citizen_id, request_id, organization_id, created_by, proposed_appointment_at, confirmed_appointment_at, appointment_location, agreed_price, currency, price_decision, doctor_response, status, organization_response_notes, created_at, updated_at, organization_response'
    )
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as AppointmentTicketRow[], error: null };
}

export async function fetchProviderReferralDetails(
  ticketId: string
): Promise<ServiceResult<ProviderReferralDetails>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('get_provider_referral_details', {
    p_ticket_id: ticketId,
  });

  if (error) return { data: null, error: classifySupabaseError(error) };
  const row = Array.isArray(data) ? data[0] : data;
  return { data: (row as ProviderReferralDetails | undefined) ?? null, error: null };
}

export async function fetchProviderStaffMembers(
  organizationId: string
): Promise<ServiceResult<OrganizationMemberRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  // The database RPC verifies that the caller is an active organization_admin
  // for this exact organization. Do not query organization_members broadly.
  const { data, error } = await client.rpc('get_provider_org_staff', {
    p_organization_id: organizationId,
  });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as OrganizationMemberRow[], error: null };
}

export async function checkIsActiveAdmin(): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('is_active_admin');
  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: Boolean(data), error: null };
}

export async function checkIsAllowlistedAdminIdentity(): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('is_allowlisted_admin_identity');
  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: Boolean(data), error: null };
}

export async function resolveOwnAdminRole(userId: string): Promise<ServiceResult<AdminRole | null>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('admin_members')
    .select('id, user_id, admin_role, active, created_at')
    .eq('user_id', userId)
    .eq('active', true)
    .maybeSingle();

  if (error) {
    return { data: null, error: classifySupabaseError(error) };
  }
  const row = data as AdminMemberRow | null;
  return { data: row?.admin_role ?? null, error: null };
}

export async function fetchAdminOrganizations(): Promise<ServiceResult<OrganizationRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('organizations')
    .select('id, name, description, email, phone, website, address, verified, created_at, provider_type')
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as OrganizationRow[], error: null };
}

export async function fetchAdminServices(): Promise<ServiceResult<ServiceRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('services')
    .select('id, organization_id, name, description, category, location, active, created_at')
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as ServiceRow[], error: null };
}

export async function fetchAdminRequests(): Promise<ServiceResult<RequestRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('requests')
    .select('id, citizen_id, service_id, reference_number, description, status, created_at, updated_at')
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as RequestRow[], error: null };
}

export async function fetchAdminAppointmentTickets(): Promise<ServiceResult<AppointmentTicketRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('appointment_tickets')
    .select(
      'id, ticket_code, citizen_id, request_id, organization_id, created_by, proposed_appointment_at, confirmed_appointment_at, appointment_location, agreed_price, currency, price_decision, doctor_response, status, organization_response_notes, created_at, updated_at, organization_response'
    )
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as AppointmentTicketRow[], error: null };
}

export async function fetchAdminAuditLogs(): Promise<ServiceResult<AuditLogRow[]>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('audit_logs')
    .select('id, actor_id, action, entity_type, entity_id, details, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: (data ?? []) as AuditLogRow[], error: null };
}

export async function rpcCreateAppointmentTicket(
  requestId: string,
  organizationId: string
): Promise<ServiceResult<{ ticket_id: string; ticket_code: string }>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('create_appointment_ticket', {
    p_request_id: requestId,
    p_organization_id: organizationId,
  });

  if (error) return { data: null, error: classifySupabaseError(error) };
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.ticket_id || !row?.ticket_code) return { data: null, error: 'unavailable' };
  return { data: row as { ticket_id: string; ticket_code: string }, error: null };
}

export async function rpcGrantReferralConsent(
  ticketId: string,
  language: 'en' | 'rw' | 'fr'
): Promise<ServiceResult<string>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('grant_referral_consent', {
    p_ticket_id: ticketId,
    p_language: language,
  });
  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: String(data), error: null };
}

export async function rpcDeclineReferralConsent(ticketId: string): Promise<ServiceResult<string>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('decline_referral_consent', {
    p_ticket_id: ticketId,
  });
  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: String(data), error: null };
}

export async function rpcScheduleAppointment(
  ticketId: string,
  proposedAt: string,
  location: string
): Promise<ServiceResult<string>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('schedule_appointment', {
    p_ticket_id: ticketId,
    p_proposed_appointment_at: proposedAt,
    p_location: location,
  });
  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data: String(data), error: null };
}

export async function rpcDecideAppointmentPrice(
  ticketId: string,
  decision: Extract<PriceDecision, 'Accepted' | 'Declined'>
): Promise<ServiceResult<unknown>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('decide_appointment_price', {
    p_ticket_id: ticketId,
    p_decision: decision,
  });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data, error: null };
}

export async function rpcRespondToAppointment(
  ticketId: string,
  response: Exclude<OrganizationResponse, 'Pending'>,
  notes: string
): Promise<ServiceResult<unknown>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('respond_to_appointment', {
    p_ticket_id: ticketId,
    p_response: response,
    p_notes: notes,
  });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data, error: null };
}

export async function rpcProposeAppointmentPrice(
  ticketId: string,
  price: number,
  currency = 'RWF'
): Promise<ServiceResult<unknown>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('propose_appointment_price', {
    p_ticket_id: ticketId,
    p_price: price,
    p_currency: currency,
  });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data, error: null };
}

export async function rpcConfirmAppointment(
  ticketId: string,
  confirmedAt: string,
  location: string
): Promise<ServiceResult<unknown>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('confirm_appointment', {
    p_ticket_id: ticketId,
    p_confirmed_at: confirmedAt,
    p_location: location,
  });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data, error: null };
}

export async function rpcSendAppointmentToOrganization(ticketId: string): Promise<ServiceResult<unknown>> {
  const client = getSupabaseClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('send_appointment_to_organization', {
    p_ticket_id: ticketId,
  });

  if (error) return { data: null, error: classifySupabaseError(error) };
  return { data, error: null };
}
