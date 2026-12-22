export type LanguageCode = 'en' | 'rw' | 'fr';

export type ProviderMemberRole = 'organization_admin' | 'doctor' | 'staff';

export type AdminRole = 'super_admin' | 'coordinator' | 'support_officer' | 'auditor';

export type PriceDecision = 'Pending' | 'Accepted' | 'Declined' | 'Change requested';

export type OrganizationResponse =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Reschedule requested';

export type AppointmentStatus =
  | 'Draft'
  | 'Sent to organization'
  | 'Received by organization'
  | 'Awaiting doctor response'
  | 'Awaiting citizen price approval'
  | 'Price change requested'
  | 'Awaiting appointment confirmation'
  | 'Confirmed'
  | 'Declined by organization'
  | 'Declined by citizen'
  | 'Reschedule requested'
  | 'Completed'
  | 'Cancelled';

export const APPOINTMENT_STATUS_ORDER: AppointmentStatus[] = [
  'Draft',
  'Sent to organization',
  'Received by organization',
  'Awaiting doctor response',
  'Awaiting citizen price approval',
  'Price change requested',
  'Awaiting appointment confirmation',
  'Confirmed',
  'Declined by organization',
  'Declined by citizen',
  'Reschedule requested',
  'Completed',
  'Cancelled',
];

export interface CitizenRow {
  id: string;
  full_name: string;
  preferred_language: string;
  district: string | null;
  created_at: string;
}


export type ProviderApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface ProviderStaffInvitationRow {
  id: string;
  email: string;
  member_role: 'doctor' | 'staff';
  created_at: string;
  expires_at: string;
}

export interface MyProviderStaffInvitationRow {
  id: string;
  organization_id: string;
  organization_name: string;
  member_role: 'doctor' | 'staff';
  created_at: string;
  expires_at: string;
}

export interface ProviderApplicationRow {
  id: string;
  applicant_user_id: string;
  organization_name: string;
  provider_type: string;
  contact_email: string;
  phone: string;
  website: string | null;
  address: string;
  description: string;
  registration_reference: string | null;
  professional_credential_reference: string | null;
  application_status: ProviderApplicationStatus;
  review_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  organization_id: string | null;
  publicly_listed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrganizationRow {
  id: string;
  name: string;
  description: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  verified: boolean;
  created_at: string;
  provider_type: string | null;
  is_test_fixture?: boolean;
}

export interface ServiceRow {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  category: string | null;
  location: string | null;
  active: boolean;
  created_at: string;
}

export interface BookingOfferRow {
  id: string;
  request_id: string;
  citizen_id: string;
  provider_organization_id: string;
  provider_name: string;
  appointment_at: string;
  appointment_location: string;
  proposed_price: number;
  currency: 'RWF';
  citizen_message: string | null;
  status: 'Offered' | 'Accepted' | 'Change requested' | 'Declined' | 'Confirmed' | 'Cancelled';
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface RequestRow {
  id: string;
  citizen_id: string;
  service_id: string | null;
  reference_number: string;
  description: string;
  status: string;
  preferred_appointment_date?: string | null;
  preferred_appointment_time?: string | null;
  preferred_consultation_mode?: 'in_person' | 'online' | 'either' | null;
  preferred_location?: string | null;
  affordability_note?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConsentRecordRow {
  id: string;
  citizen_id: string;
  request_id: string | null;
  organization_id: string | null;
  consent_given: boolean;
  consent_text: string | null;
  consented_at: string | null;
  withdrawn_at: string | null;
  created_at: string;
}

export interface NotificationRow {
  id: string;
  citizen_id: string;
  request_id: string | null;
  title: string;
  message: string;
  channel: string | null;
  sent_at: string | null;
  read_at: string | null;
  created_at: string;
}

export interface AccountNotificationRow {
  id: string;
  recipient_user_id: string;
  appointment_ticket_id: string | null;
  request_id: string | null;
  notification_type: string | null;
  title: string;
  message: string;
  channel: string | null;
  delivery_status: string | null;
  read_at: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface OrganizationMemberRow {
  id: string;
  organization_id: string;
  user_id: string;
  member_role: ProviderMemberRole;
  active: boolean;
  created_at: string;
}

export interface AdminMemberRow {
  id: string;
  user_id: string;
  admin_role: AdminRole;
  active: boolean;
  must_change_password: boolean;
  created_at: string;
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

export interface AppointmentTicketRow {
  id: string;
  ticket_code: string;
  citizen_id: string;
  request_id: string | null;
  organization_id: string;
  created_by: string | null;
  proposed_appointment_at: string | null;
  confirmed_appointment_at: string | null;
  appointment_location: string | null;
  agreed_price: number | null;
  currency: string;
  price_decision: PriceDecision;
  doctor_response: string | null;
  status: AppointmentStatus;
  organization_response_notes: string | null;
  created_at: string;
  updated_at: string;
  organization_response: OrganizationResponse;
}

export interface AppointmentTicketHistoryRow {
  id: string;
  appointment_ticket_id: string;
  old_status: string | null;
  new_status: string;
  changed_by: string | null;
  notes: string | null;
  created_at: string;
}

export interface RequestStatusHistoryRow {
  id: string;
  request_id: string;
  old_status: string | null;
  new_status: string;
  changed_by: string | null;
  notes: string | null;
  created_at: string;
}

export interface AuditLogRow {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface PublicServiceWithProvider extends ServiceRow {
  organization?: Pick<OrganizationRow, 'id' | 'name' | 'provider_type' | 'verified' | 'address' | 'is_test_fixture'> | null;
}

export type ResolvedAccountKind =
  | 'anonymous'
  | 'incomplete_registration'
  | 'recovery_session'
  | 'citizen'
  | 'provider'
  | 'provider_invitation_pending'
  | 'provider_applicant'
  | 'provider_application_rejected'
  | 'provider_application_approved'
  | 'provider_suspended'
  | 'admin'
  | 'unassigned';
