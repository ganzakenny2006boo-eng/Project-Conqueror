import { getBackendClient } from '../lib/backendClient';
import type {
  AccountNotificationRow,
  BookingOfferRow,
  AdminMemberRow,
  AdminRole,
  AppointmentTicketHistoryRow,
  AppointmentTicketRow,
  AuditLogRow,
  CitizenRow,
  ConsentRecordRow,
  NotificationRow,
  OrganizationMemberRow,
  ProviderApplicationRow,
  OrganizationResponse,
  OrganizationRow,
  PriceDecision,
  PublicServiceWithProvider,
  RequestRow,
  RequestStatusHistoryRow,
  ServiceRow,
  ProviderStaffInvitationRow,
  MyProviderStaffInvitationRow,
  LanguageCode,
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

function classifyBackendError(error: { code?: string; message?: string }): SafeServiceError {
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


export interface ProviderApplicationInput {
  organizationName: string;
  providerType: string;
  contactEmail: string;
  phone: string;
  website: string;
  address: string;
  description: string;
  registrationReference: string;
  professionalCredentialReference: string;
}

export async function fetchOwnProviderApplication(): Promise<ServiceResult<ProviderApplicationRow | null>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client
    .from('provider_applications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data as ProviderApplicationRow | null) ?? null, error: null };
}

export async function fetchProviderApplications(): Promise<ServiceResult<ProviderApplicationRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client
    .from('provider_applications')
    .select('*')
    .order('created_at', { ascending: true });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as ProviderApplicationRow[], error: null };
}

export async function submitProviderApplication(
  input: ProviderApplicationInput
): Promise<ServiceResult<string>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('submit_provider_application', {
    p_organization_name: input.organizationName,
    p_provider_type: input.providerType,
    p_contact_email: input.contactEmail,
    p_phone: input.phone,
    p_website: input.website || null,
    p_address: input.address,
    p_description: input.description,
    p_registration_reference: input.registrationReference || null,
    p_professional_credential_reference: input.professionalCredentialReference || null,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: String(data), error: null };
}

export async function reviewProviderApplication(
  applicationId: string,
  decision: 'approved' | 'rejected',
  reviewNotes: string
): Promise<ServiceResult<string | null>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('review_provider_application', {
    p_application_id: applicationId,
    p_decision: decision,
    p_review_notes: reviewNotes,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: data ? String(data) : null, error: null };
}

export async function publishVerifiedProviderApplication(
  applicationId: string,
  verificationNotes: string
): Promise<ServiceResult<string | null>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('publish_verified_provider_application', {
    p_application_id: applicationId,
    p_verification_notes: verificationNotes,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: data ? String(data) : null, error: null };
}

export async function fetchVerifiedProviders(): Promise<ServiceResult<OrganizationRow[]>> {
  const client = getBackendClient();
  if (!client) {
    return { data: [], error: null, liveDisabled: true };
  }

  const { data, error } = await client
    .from('organizations')
    .select('id, name, description, email, phone, website, address, verified, created_at, provider_type, is_test_fixture')
    .eq('verified', true)
    .eq('is_test_fixture', false)
    .order('name', { ascending: true });

  if (error) {
    return { data: null, error: classifyBackendError(error) };
  }
  return { data: (data ?? []) as OrganizationRow[], error: null };
}

export async function fetchActivePublicServices(): Promise<ServiceResult<PublicServiceWithProvider[]>> {
  const client = getBackendClient();
  if (!client) {
    return { data: [], error: null, liveDisabled: true };
  }

  const { data, error } = await client
    .from('services')
    .select(
      'id, organization_id, name, description, category, location, active, created_at, organizations!inner(id, name, provider_type, verified, address, is_test_fixture)'
    )
    .eq('active', true)
    .eq('organizations.verified', true)
    .eq('organizations.is_test_fixture', false)
    .order('name', { ascending: true });

  if (error) {
    return { data: null, error: classifyBackendError(error) };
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


export async function fetchOwnLanguagePreference(): Promise<ServiceResult<LanguageCode>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client
    .from('account_preferences')
    .select('preferred_language')
    .maybeSingle();
  if (error) return { data: null, error: classifyBackendError(error) };
  const value = data?.preferred_language;
  if (value !== 'en' && value !== 'rw' && value !== 'fr') {
    return { data: null, error: null };
  }
  return { data: value, error: null };
}

export async function saveOwnLanguagePreference(language: LanguageCode): Promise<ServiceResult<LanguageCode>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError || !authData.user) return { data: null, error: 'permission_denied' };
  const { data, error } = await client
    .from('account_preferences')
    .upsert({ user_id: authData.user.id, preferred_language: language, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
    .select('preferred_language')
    .single();
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: data.preferred_language as LanguageCode, error: null };
}

export async function fetchCitizenProfile(userId: string): Promise<ServiceResult<CitizenRow>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('citizens')
    .select('id, full_name, preferred_language, district, created_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data as CitizenRow | null) ?? null, error: null };
}

export async function createCitizenProfile(payload: {
  id: string;
  full_name: string;
  preferred_language: string;
  district?: string | null;
}): Promise<ServiceResult<CitizenRow>> {
  const client = getBackendClient();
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

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: data as CitizenRow, error: null };
}

export async function ensureCitizenProfile(payload: {
  id: string;
  full_name: string;
  preferred_language: string;
  district?: string | null;
}): Promise<ServiceResult<CitizenRow>> {
  const existing = await fetchCitizenProfile(payload.id);
  if (existing.error || existing.data) return existing;

  const created = await createCitizenProfile(payload);
  if (created.data) return created;

  // A concurrent OAuth callback may have inserted the same profile.
  // Re-read by the auth user ID instead of creating a duplicate.
  const afterInsert = await fetchCitizenProfile(payload.id);
  if (afterInsert.data) return afterInsert;
  return created;
}

export async function updateCitizenProfile(
  userId: string,
  payload: { full_name: string; preferred_language: string; district: string | null }
): Promise<ServiceResult<CitizenRow>> {
  const client = getBackendClient();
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

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: data as CitizenRow, error: null };
}

export async function fetchCitizenRequests(citizenId: string): Promise<ServiceResult<RequestRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('requests')
    .select('id, citizen_id, service_id, reference_number, description, status, preferred_appointment_date, preferred_appointment_time, preferred_consultation_mode, preferred_location, affordability_note, created_at, updated_at')
    .eq('citizen_id', citizenId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as RequestRow[], error: null };
}

export async function createCitizenRequest(payload: {
  citizen_id: string;
  service_id: string | null;
  reference_number: string;
  description: string;
  preferred_appointment_date?: string | null;
  preferred_appointment_time?: string | null;
  preferred_consultation_mode?: 'in_person' | 'online' | 'either' | null;
  preferred_location?: string | null;
  affordability_note?: string | null;
}): Promise<ServiceResult<RequestRow>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('requests')
    .insert({
      citizen_id: payload.citizen_id,
      service_id: payload.service_id || null,
      reference_number: payload.reference_number,
      description: payload.description.trim(),
      preferred_appointment_date: payload.preferred_appointment_date || null,
      preferred_appointment_time: payload.preferred_appointment_time || null,
      preferred_consultation_mode: payload.preferred_consultation_mode || null,
      preferred_location: payload.preferred_location?.trim() || null,
      affordability_note: payload.affordability_note?.trim() || null,
      status: 'Pending',
    })
    .select('id, citizen_id, service_id, reference_number, description, status, preferred_appointment_date, preferred_appointment_time, preferred_consultation_mode, preferred_location, affordability_note, created_at, updated_at')
    .single();

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: data as RequestRow, error: null };
}

export async function fetchCitizenConsentRecords(citizenId: string): Promise<ServiceResult<ConsentRecordRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('consent_records')
    .select('id, citizen_id, request_id, organization_id, consent_given, consent_text, consented_at, withdrawn_at, created_at')
    .eq('citizen_id', citizenId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as ConsentRecordRow[], error: null };
}

export async function withdrawCitizenConsent(
  consentId: string
): Promise<ServiceResult<unknown>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('withdraw_referral_consent', {
    p_consent_id: consentId,
  });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data, error: null };
}

export async function fetchCitizenNotifications(citizenId: string): Promise<ServiceResult<NotificationRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('notifications')
    .select('id, citizen_id, request_id, title, message, channel, sent_at, read_at, created_at')
    .eq('citizen_id', citizenId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as NotificationRow[], error: null };
}

export async function fetchAccountNotifications(userId: string): Promise<ServiceResult<AccountNotificationRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('account_notifications')
    .select(
      'id, recipient_user_id, appointment_ticket_id, request_id, notification_type, title, message, channel, delivery_status, read_at, sent_at, created_at'
    )
    .eq('recipient_user_id', userId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as AccountNotificationRow[], error: null };
}

export async function fetchCitizenAppointments(citizenId: string): Promise<ServiceResult<AppointmentTicketRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('appointment_tickets')
    .select(
      'id, ticket_code, citizen_id, request_id, organization_id, created_by, proposed_appointment_at, confirmed_appointment_at, appointment_location, agreed_price, currency, price_decision, doctor_response, status, created_at, updated_at, organization_response'
    )
    .eq('citizen_id', citizenId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as AppointmentTicketRow[], error: null };
}

export async function fetchRequestHistory(requestIds: string[]): Promise<ServiceResult<RequestStatusHistoryRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  if (requestIds.length === 0) return { data: [], error: null };

  const { data, error } = await client
    .from('request_status_history')
    .select('id, request_id, old_status, new_status, changed_by, created_at')
    .in('request_id', requestIds)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as RequestStatusHistoryRow[], error: null };
}

export interface InternalAppointmentNote {
  note_source: 'provider_response' | 'appointment_history' | 'request_history';
  note: string;
  created_at: string;
  author_user_id: string | null;
}

/**
 * Server-authorized retrieval of internal notes.
 * The database RPC permits active super admins to see all notes and
 * consented organisation admins to see only their own organisation response.
 * Citizens and ordinary provider staff are rejected by the database function.
 */
export async function fetchAuthorizedAppointmentNotes(
  ticketId: string
): Promise<ServiceResult<InternalAppointmentNote[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('get_authorized_appointment_notes', {
    p_ticket_id: ticketId,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as InternalAppointmentNote[], error: null };
}

export async function fetchAppointmentHistory(
  ticketIds: string[]
): Promise<ServiceResult<AppointmentTicketHistoryRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  if (ticketIds.length === 0) return { data: [], error: null };

  const { data, error } = await client
    .from('appointment_ticket_history')
    .select('id, appointment_ticket_id, old_status, new_status, changed_by, created_at')
    .in('appointment_ticket_id', ticketIds)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as AppointmentTicketHistoryRow[], error: null };
}

export async function fetchProviderMemberships(userId: string): Promise<ServiceResult<OrganizationMemberRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('organization_members')
    .select('id, organization_id, user_id, member_role, active, created_at')
    .eq('user_id', userId);

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as OrganizationMemberRow[], error: null };
}

export async function fetchProviderOrganization(organizationId: string): Promise<ServiceResult<OrganizationRow>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('organizations')
    .select('id, name, description, email, phone, website, address, verified, created_at, provider_type')
    .eq('id', organizationId)
    .maybeSingle();

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data as OrganizationRow | null) ?? null, error: null };
}

export async function fetchProviderServices(organizationId: string): Promise<ServiceResult<ServiceRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('services')
    .select('id, organization_id, name, description, category, location, active, created_at')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as ServiceRow[], error: null };
}

export async function fetchProviderAppointments(
  organizationId: string
): Promise<ServiceResult<AppointmentTicketRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('appointment_tickets')
    .select(
      'id, ticket_code, citizen_id, request_id, organization_id, created_by, proposed_appointment_at, confirmed_appointment_at, appointment_location, agreed_price, currency, price_decision, doctor_response, status, created_at, updated_at, organization_response'
    )
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as AppointmentTicketRow[], error: null };
}

export async function fetchProviderStaffMembers(
  organizationId: string
): Promise<ServiceResult<OrganizationMemberRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  // The database RPC verifies that the caller is an active organization_admin
  // for this exact organization. Do not query organization_members broadly.
  const { data, error } = await client.rpc('get_provider_org_staff', {
    p_organization_id: organizationId,
  });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as OrganizationMemberRow[], error: null };
}

export async function checkIsAllowlistedAdminIdentity(): Promise<ServiceResult<boolean>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('is_allowlisted_admin_identity');
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: Boolean(data), error: null };
}

export async function checkIsActiveAdmin(): Promise<ServiceResult<boolean>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('is_active_admin');
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: Boolean(data), error: null };
}

export async function resolveOwnAdminRole(userId: string): Promise<ServiceResult<AdminRole | null>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('admin_members')
    .select('id, user_id, admin_role, active, must_change_password, created_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    return { data: null, error: classifyBackendError(error) };
  }
  const row = data as AdminMemberRow | null;
  return { data: row?.admin_role ?? null, error: null };
}

export async function fetchAdminOrganizations(): Promise<ServiceResult<OrganizationRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('organizations')
    .select('id, name, description, email, phone, website, address, verified, created_at, provider_type')
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as OrganizationRow[], error: null };
}

export async function fetchAdminServices(): Promise<ServiceResult<ServiceRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('services')
    .select('id, organization_id, name, description, category, location, active, created_at')
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as ServiceRow[], error: null };
}

export async function fetchAdminRequests(): Promise<ServiceResult<RequestRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('requests')
    .select('id, citizen_id, service_id, reference_number, description, status, preferred_appointment_date, preferred_appointment_time, preferred_consultation_mode, preferred_location, affordability_note, created_at, updated_at')
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as RequestRow[], error: null };
}

export async function fetchAdminAppointmentTickets(): Promise<ServiceResult<AppointmentTicketRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('appointment_tickets')
    .select(
      'id, ticket_code, citizen_id, request_id, organization_id, created_by, proposed_appointment_at, confirmed_appointment_at, appointment_location, agreed_price, currency, price_decision, doctor_response, status, created_at, updated_at, organization_response'
    )
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as AppointmentTicketRow[], error: null };
}

export async function fetchAdminAuditLogs(): Promise<ServiceResult<AuditLogRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client
    .from('audit_logs')
    .select('id, actor_id, action, entity_type, entity_id, details, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as AuditLogRow[], error: null };
}

export interface CreatedReferralTicket {
  ticket_id: string;
  ticket_code: string;
}

export interface ProviderReferralDetails {
  citizen_full_name: string;
  citizen_district: string | null;
  request_reference: string;
  request_description: string;
  service_name: string | null;
  request_created_at: string;
  preferred_appointment_date: string | null;
  preferred_appointment_time: string | null;
  preferred_consultation_mode: 'in_person' | 'online' | 'either' | null;
  preferred_location: string | null;
  affordability_note: string | null;
}

export async function rpcCreateAppointmentTicket(
  requestId: string,
  organizationId: string
): Promise<ServiceResult<CreatedReferralTicket[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('create_appointment_ticket', {
    p_request_id: requestId,
    p_organization_id: organizationId,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as CreatedReferralTicket[], error: null };
}

export async function rpcGrantReferralConsent(
  ticketId: string,
  language: 'en' | 'rw' | 'fr'
): Promise<ServiceResult<unknown>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('grant_referral_consent', {
    p_ticket_id: ticketId,
    p_language: language,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data, error: null };
}

export async function rpcDeclineReferralConsent(
  ticketId: string
): Promise<ServiceResult<unknown>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('decline_referral_consent', {
    p_ticket_id: ticketId,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data, error: null };
}

export async function fetchProviderReferralDetails(
  ticketId: string
): Promise<ServiceResult<ProviderReferralDetails>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('get_provider_referral_details', {
    p_ticket_id: ticketId,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  const row = Array.isArray(data) ? data[0] : data;
  return { data: (row as ProviderReferralDetails | null) ?? null, error: null };
}

export async function rpcDecideAppointmentPrice(
  ticketId: string,
  decision: Extract<PriceDecision, 'Accepted' | 'Declined' | 'Change requested'>
): Promise<ServiceResult<unknown>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('decide_appointment_price', {
    p_ticket_id: ticketId,
    p_decision: decision,
  });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data, error: null };
}

export async function rpcRespondToAppointment(
  ticketId: string,
  response: Exclude<OrganizationResponse, 'Pending'>,
  notes: string
): Promise<ServiceResult<unknown>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('respond_to_appointment', {
    p_ticket_id: ticketId,
    p_response: response,
    p_notes: notes,
  });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data, error: null };
}

export async function rpcProposeAppointmentPrice(
  ticketId: string,
  price: number,
  currency = 'RWF'
): Promise<ServiceResult<unknown>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('propose_appointment_price', {
    p_ticket_id: ticketId,
    p_price: price,
    p_currency: currency,
  });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data, error: null };
}

export async function rpcReopenRescheduledReferral(
  ticketId: string
): Promise<ServiceResult<unknown>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('reopen_rescheduled_referral', {
    p_ticket_id: ticketId,
  });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data, error: null };
}

export async function rpcScheduleAppointment(
  ticketId: string,
  proposedAt: string,
  location: string
): Promise<ServiceResult<unknown>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('schedule_appointment', {
    p_ticket_id: ticketId,
    p_proposed_appointment_at: proposedAt,
    p_location: location,
  });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data, error: null };
}

export async function rpcConfirmAppointment(
  ticketId: string,
  confirmedAt: string,
  location: string
): Promise<ServiceResult<unknown>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('confirm_appointment', {
    p_ticket_id: ticketId,
    p_confirmed_at: confirmedAt,
    p_location: location,
  });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data, error: null };
}

export async function rpcSendAppointmentToOrganization(ticketId: string): Promise<ServiceResult<unknown>> {
  const client = getBackendClient();
  if (!client) return disabledResult();

  const { data, error } = await client.rpc('send_appointment_to_organization', {
    p_ticket_id: ticketId,
  });

  if (error) return { data: null, error: classifyBackendError(error) };
  return { data, error: null };
}


export type ProviderEvidenceKind = 'organisation_registration' | 'professional_credential' | 'supporting_document';
export interface ProviderEvidenceFile {
  name: string;
  path: string;
  created_at: string | null;
  size: number | null;
}

const PROVIDER_EVIDENCE_BUCKET = 'provider-application-evidence';

export async function uploadProviderApplicationEvidence(
  userId: string,
  applicationId: string,
  kind: ProviderEvidenceKind,
  file: File
): Promise<ServiceResult<ProviderEvidenceFile>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
  if (!allowedTypes.includes(file.type) || file.size <= 0 || file.size > 10 * 1024 * 1024) {
    return { data: null, error: 'unavailable' };
  }
  const extension = file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : 'jpg';
  const path = `${userId}/${applicationId}/${kind}_${crypto.randomUUID()}.${extension}`;
  const { data, error } = await client.storage.from(PROVIDER_EVIDENCE_BUCKET).upload(path, file, {
    contentType: file.type,
    cacheControl: '0',
    upsert: false,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: { name: file.name, path: data.path, created_at: new Date().toISOString(), size: file.size }, error: null };
}

export async function listProviderApplicationEvidence(
  userId: string,
  applicationId: string
): Promise<ServiceResult<ProviderEvidenceFile[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const prefix = `${userId}/${applicationId}`;
  const { data, error } = await client.storage.from(PROVIDER_EVIDENCE_BUCKET).list(prefix, {
    limit: 20,
    sortBy: { column: 'created_at', order: 'asc' },
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  const files = (data ?? []).filter((item: any) => item.id).map((item: any) => ({
    name: item.name,
    path: `${prefix}/${item.name}`,
    created_at: item.created_at ?? null,
    size: item.metadata?.size ? Number(item.metadata.size) : null,
  }));
  return { data: files, error: null };
}

export async function createProviderEvidenceSignedUrl(path: string): Promise<ServiceResult<string>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.storage.from(PROVIDER_EVIDENCE_BUCKET).createSignedUrl(path, 60, { download: true });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: data.signedUrl, error: null };
}


export async function rpcSaveProviderService(payload: {
  organizationId: string;
  serviceId: string | null;
  name: string;
  description: string;
  category: string;
  location: string;
  active: boolean;
}): Promise<ServiceResult<string>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('save_provider_service', {
    p_organization_id: payload.organizationId,
    p_service_id: payload.serviceId,
    p_name: payload.name,
    p_description: payload.description,
    p_category: payload.category,
    p_location: payload.location,
    p_active: payload.active,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: String(data), error: null };
}


export async function markOwnNotificationRead(
  notificationId: string,
  kind: 'account' | 'citizen'
): Promise<ServiceResult<boolean>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('mark_own_notification_read', {
    p_notification_id: notificationId,
    p_notification_kind: kind,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: Boolean(data), error: null };
}


export async function sendProviderStaffInvitation(payload: {
  organizationId: string;
  email: string;
  memberRole: 'doctor' | 'staff';
}): Promise<ServiceResult<{ delivery: 'email' | 'in_app' }>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.functions.invoke('invite-provider-staff', {
    body: payload,
  });
  if (error || data?.success !== true) {
    return { data: null, error: classifyBackendError(error ?? { message: 'Invitation failed.' }) };
  }
  return { data: { delivery: data.delivery === 'in_app' ? 'in_app' : 'email' }, error: null };
}

export async function fetchProviderOrgStaffInvitations(
  organizationId: string
): Promise<ServiceResult<ProviderStaffInvitationRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('get_provider_org_staff_invitations', {
    p_organization_id: organizationId,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as ProviderStaffInvitationRow[], error: null };
}

export async function cancelProviderStaffInvitation(id: string): Promise<ServiceResult<boolean>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('cancel_provider_staff_invitation', {
    p_invitation_id: id,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: Boolean(data), error: null };
}

export async function fetchMyProviderStaffInvitations(): Promise<ServiceResult<MyProviderStaffInvitationRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('get_my_provider_staff_invitations');
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as MyProviderStaffInvitationRow[], error: null };
}

export async function checkHasMyProviderStaffInvitations(): Promise<ServiceResult<boolean>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('has_my_provider_staff_invitations');
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: Boolean(data), error: null };
}

export async function acceptProviderStaffInvitation(id: string): Promise<ServiceResult<string>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('accept_provider_staff_invitation', {
    p_invitation_id: id,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: String(data), error: null };
}

export async function declineProviderStaffInvitation(id: string): Promise<ServiceResult<boolean>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('decline_provider_staff_invitation', {
    p_invitation_id: id,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: Boolean(data), error: null };
}

export async function fetchCitizenBookingOffers(citizenId: string): Promise<ServiceResult<BookingOfferRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client
    .from('booking_offers')
    .select('id, request_id, citizen_id, provider_organization_id, provider_name, appointment_at, appointment_location, proposed_price, currency, citizen_message, status, created_by, created_at, updated_at')
    .eq('citizen_id', citizenId)
    .order('created_at', { ascending: false });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as BookingOfferRow[], error: null };
}

export async function fetchAdminBookingOffers(): Promise<ServiceResult<BookingOfferRow[]>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client
    .from('booking_offers')
    .select('id, request_id, citizen_id, provider_name, appointment_at, appointment_location, proposed_price, currency, citizen_message, status, created_by, created_at, updated_at')
    .order('created_at', { ascending: false });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: (data ?? []) as BookingOfferRow[], error: null };
}

export async function rpcAdminSendBookingOffer(input: {
  requestId: string;
  providerOrganizationId: string;
  appointmentAt: string;
  appointmentLocation: string;
  proposedPrice: number;
  citizenMessage?: string;
}): Promise<ServiceResult<string>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('admin_send_booking_offer', {
    p_request_id: input.requestId,
    p_provider_organization_id: input.providerOrganizationId,
    p_appointment_at: input.appointmentAt,
    p_appointment_location: input.appointmentLocation,
    p_proposed_price: input.proposedPrice,
    p_citizen_message: input.citizenMessage?.trim() || null,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: String(data), error: null };
}

export async function rpcCitizenDecideBookingOffer(
  offerId: string,
  decision: 'Accepted' | 'Declined' | 'Change requested',
  message?: string
): Promise<ServiceResult<string>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('citizen_decide_booking_offer', {
    p_offer_id: offerId,
    p_decision: decision,
    p_message: message?.trim() || null,
  });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: String(data), error: null };
}

export async function rpcAdminConfirmBookingOffer(offerId: string): Promise<ServiceResult<string>> {
  const client = getBackendClient();
  if (!client) return disabledResult();
  const { data, error } = await client.rpc('admin_confirm_booking_offer', { p_offer_id: offerId });
  if (error) return { data: null, error: classifyBackendError(error) };
  return { data: String(data), error: null };
}
