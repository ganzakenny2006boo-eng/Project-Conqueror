export interface RpcSignatureSpec {
  name:
    | 'confirm_appointment'
    | 'create_appointment_ticket'
    | 'decline_referral_consent'
    | 'grant_referral_consent'
    | 'schedule_appointment'
    | 'decide_appointment_price'
    | 'is_active_admin'
    | 'get_provider_org_staff'
    | 'propose_appointment_price'
    | 'respond_to_appointment'
    | 'send_appointment_to_organization'
    | 'withdraw_referral_consent';
  params: string[];
  description: string;
}

export const KNOWN_PUBLIC_RPCS: RpcSignatureSpec[] = [
  {
    name: 'create_appointment_ticket',
    params: ['p_request_id', 'p_organization_id'],
    description: 'Creates a draft referral ticket for an active support request and a verified provider.',
  },
  {
    name: 'grant_referral_consent',
    params: ['p_ticket_id', 'p_language'],
    description: 'Records explicit citizen consent and sends the referral to the verified provider.',
  },
  {
    name: 'decline_referral_consent',
    params: ['p_ticket_id'],
    description: 'Records that the citizen declined the proposed referral and prevents provider access.',
  },
  {
    name: 'schedule_appointment',
    params: ['p_ticket_id', 'p_proposed_appointment_at', 'p_location'],
    description: 'Allows an authorised provider administrator to propose a schedule after price acceptance.',
  },
  {
    name: 'withdraw_referral_consent',
    params: ['p_consent_id'],
    description: 'Atomically withdraws citizen consent, cancels active referrals, blocks provider access, and records notifications and audit history.',
  },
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
    description: 'Records organization response (Approved, Rejected, Reschedule requested) and notes.',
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
    id: 'provider-applications',
    area: 'public',
    feature: 'Support Provider application submission (/apply/provider)',
    requirement:
      'Production provider_applications storage and review/publish RPCs exist. The public application form remains intentionally disabled until provider onboarding agreements and evidence-review procedures are approved.',
  },
  {
    id: 'otp-first-registration-guard',
    area: 'auth',
    feature: 'OTP-first citizen registration without existing-account takeover',
    requirement:
      'Add a server-side Edge Function or Auth hook to verify whether an email already belongs to an existing citizen, provider, or admin before issuing a registration OTP.',
  },
  {
    id: 'provider-invitations',
    area: 'provider',
    feature: 'Provider staff invitation and onboarding',
    requirement:
      'Production invitation tables and role-checked invitation/acceptance RPCs exist; the provider portal invitation UI is not yet wired.',
  },
  {
    id: 'individual-referral-assignment',
    area: 'provider',
    feature: 'Assigning referrals to individual doctors or staff',
    requirement:
      'Add an assigned_member_id column (or assignment table) and RLS policies differentiating organization_admin, doctor, and staff access.',
  },
  {
    id: 'general-audit-log-endpoint',
    area: 'admin',
    feature: 'Comprehensive audit logging & auditor read views',
    requirement:
      'Admin/auditor audit-log read policy and SELECT permission are present; remaining work is to review trigger coverage for every sensitive mutation.',
  },
];
