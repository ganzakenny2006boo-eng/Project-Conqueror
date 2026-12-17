export interface RpcSignatureSpec {
  name:
    | 'confirm_appointment'
    | 'decide_appointment_price'
    | 'is_active_admin'
    | 'get_provider_org_staff'
    | 'propose_appointment_price'
    | 'respond_to_appointment'
    | 'schedule_appointment'
    | 'send_appointment_to_organization';
  params: string[];
  description: string;
}

export const KNOWN_PUBLIC_RPCS: RpcSignatureSpec[] = [
  {
    name: 'confirm_appointment',
    params: ['p_ticket_id', 'p_confirmed_at', 'p_location'],
    description: 'Confirms a scheduled appointment date/time and location for an appointment ticket.',
  },
  {
    name: 'decide_appointment_price',
    params: ['p_ticket_id', 'p_decision'],
    description: 'Allows the citizen to record Accepted or Declined on a proposed appointment price.',
  },
  {
    name: 'is_active_admin',
    params: [],
    description: 'Returns boolean indicating active administrator membership (does not return exact admin_role).',
  },
  {
    name: 'get_provider_org_staff',
    params: ['p_organization_id'],
    description: 'Returns staff for one organisation only after verifying the caller is its active organization_admin.',
  },
  {
    name: 'propose_appointment_price',
    params: ['p_ticket_id', 'p_price', 'p_currency'],
    description: 'Proposes an agreed price and currency (default RWF) on an appointment ticket.',
  },
  {
    name: 'respond_to_appointment',
    params: ['p_ticket_id', 'p_response', 'p_notes'],
    description: 'Records organisation response (Approved, Rejected, Reschedule requested) and notes.',
  },
  {
    name: 'schedule_appointment',
    params: ['p_ticket_id', 'p_proposed_appointment_at', 'p_location'],
    description: 'Allows an active organisation administrator for the verified provider to propose a future appointment schedule after provider approval, citizen price acceptance and active consent.',
  },
  {
    name: 'send_appointment_to_organization',
    params: ['p_ticket_id'],
    description: 'Transitions a draft appointment ticket to Sent to organization.',
  },
];

export interface BackendGapItem {
  id: string;
  area: 'public' | 'auth' | 'citizen' | 'provider' | 'admin';
  feature: string;
  requirement: string;
}

export const KNOWN_BACKEND_GAPS: BackendGapItem[] = [
  {
    id: 'individual-referral-assignment',
    area: 'provider',
    feature: 'Per-clinician referral assignment',
    requirement:
      'Referral access is scoped to the provider organisation. Individual doctor/staff assignment and per-case access separation are not implemented; add an assignment model and matching RLS only if the provider operating model requires it.',
  },
  {
    id: 'post-confirmation-rescheduling',
    area: 'provider',
    feature: 'Rescheduling an already confirmed appointment',
    requirement:
      'The current provider reschedule-request and administrator reopen flow applies before final confirmation. A separate audited request/approval flow is still needed if confirmed appointments must be rescheduled.',
  },
  {
    id: 'external-notification-delivery',
    area: 'public',
    feature: 'External email/SMS delivery for workflow notifications',
    requirement:
      'Workflow notifications are currently stored and displayed in-app. No general email/SMS delivery worker or provider has been configured or live-tested.',
  },
  {
    id: 'live-integration-verification',
    area: 'auth',
    feature: 'Live end-to-end authentication and workflow verification',
    requirement:
      'No provider organisation or provider test account is registered. Complete controlled live sign-up, invitation, consent, referral, pricing and appointment tests after redirect secrets and deployed frontend environment values are verified.',
  },
];
