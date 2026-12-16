export interface RpcSignatureSpec {
  name:
    | 'confirm_appointment'
    | 'decide_appointment_price'
    | 'is_active_admin'
    | 'get_provider_org_staff'
    | 'propose_appointment_price'
    | 'respond_to_appointment'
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
      'Create a provider_applications table (or secure Edge Function) with RLS allowing public/authenticated submission and admin review before creating organizations rows.',
  },
  {
    id: 'otp-first-registration-guard',
    area: 'auth',
    feature: 'OTP-first citizen registration without existing-account takeover',
    requirement:
      'Add a server-side Edge Function or Auth hook to verify whether an email already belongs to an existing citizen, provider, or admin before issuing a registration OTP.',
  },
  {
    id: 'admin-role-resolution',
    area: 'admin',
    feature: 'Role-specific Administrator authorisation (/admin)',
    requirement:
      'is_active_admin() returns only boolean and admin_members has no authenticated table permissions or RLS policies. Add a secure RPC (e.g. get_my_admin_role()) or self-read SELECT RLS policy on admin_members.',
  },
  {
    id: 'appointment-tickets-read',
    area: 'citizen',
    feature: 'Reading appointment_tickets across Citizen, Provider, and Admin portals',
    requirement:
      'appointment_tickets currently has no direct authenticated table permissions. Add scoped SELECT RLS policies + GRANT SELECT or dedicated SECURITY DEFINER read RPCs for owning citizens, consented organization_admin members, and active admins.',
  },
  {
    id: 'provider-invitations',
    area: 'provider',
    feature: 'Provider staff invitation and onboarding',
    requirement:
      'Add an organization_invitations table and acceptance RPC so organization_admin users can invite doctor and staff accounts safely.',
  },
  {
    id: 'individual-referral-assignment',
    area: 'provider',
    feature: 'Assigning referrals to individual doctors or staff',
    requirement:
      'Add an assigned_member_id column (or assignment table) and RLS policies differentiating organization_admin, doctor, and staff access.',
  },
  {
    id: 'citizen-consent-withdrawal-rpc',
    area: 'citizen',
    feature: 'Dedicated consent withdrawal workflow',
    requirement:
      'Verify RLS UPDATE policy on consent_records or provide a withdraw_consent(p_consent_id) RPC that updates withdrawn_at and notifies linked organizations.',
  },
  {
    id: 'general-audit-log-endpoint',
    area: 'admin',
    feature: 'Comprehensive audit logging & auditor read views',
    requirement:
      'Verify RLS read permissions on audit_logs for auditor/super_admin roles and server-side triggers for sensitive referral and verification mutations.',
  },
];
