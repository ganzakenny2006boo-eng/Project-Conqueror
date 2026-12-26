import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('RouteGuard enforces fail-closed role verification and blocks recovery/incomplete sessions', () => {
  const guardSrc = readSrc('src/components/RouteGuard.tsx');

  // Blocks recovery and incomplete sessions before checking role portals
  assert.match(guardSrc, /if\s*\(isRecoverySession\s*\|\|\s*accountKind\s*===\s*'recovery_session'\)/);
  assert.match(guardSrc, /if\s*\(isIncompleteRegistration\s*\|\|\s*accountKind\s*===\s*'incomplete_registration'\)/);

  // Admin portal requires BOTH isActiveAdminFlag AND verified adminRole
  assert.match(guardSrc, /if\s*\(accountKind\s*!==\s*'admin'\s*\|\|\s*!isActiveAdminFlag\s*\|\|\s*!adminRole\)/);

  // Provider portal requires activeProviderMembership
  assert.match(guardSrc, /if\s*\(accountKind\s*!==\s*'provider'\s*\|\|\s*!activeProviderMembership\)/);

  // Citizen portal requires citizen accountKind AND citizenProfile
  assert.match(guardSrc, /if\s*\(accountKind\s*!==\s*'citizen'\s*\|\|\s*!citizenProfile\)/);
});

test('AuthPage supports citizen and provider email registration with email OTP verification', () => {
  const authSrc = readSrc('src/pages/AuthPage.tsx');
  assert.match(authSrc, /client\.auth\.signUp\(/);
  assert.match(authSrc, /emailRedirectTo:/);
  assert.match(authSrc, /account_type: portalEntry === 'provider' \? 'provider_applicant' : 'citizen'/);
  assert.doesNotMatch(authSrc, /signInWithOAuth|googleButton|handleGoogleLogin/);
  assert.match(authSrc, /regPassword\.length < 8/);
  assert.match(authSrc, /regPassword !== regConfirmPassword/);
  assert.match(authSrc, /client\.auth\.verifyOtp\(\{ email: regEmail\.trim\(\), token: registrationOtp\.trim\(\), type: 'signup' \}\)/);
  assert.match(authSrc, /client\.auth\.resend\(\{ type: 'signup'/);
  assert.match(authSrc, /portalEntry === 'provider'\) navigate\('\/apply\/provider'\)/);
  assert.equal(authSrc.includes('reg-email-disabled'), false);
  assert.equal(authSrc.includes('registrationBlockedTitle'), false);
  assert.match(authSrc, /const entryPointList: PortalEntryPoint\[\] = \['citizen', 'provider', 'admin'\]/);
});

test('AuthContext auto-provisions email/password citizens only after admin and provider role checks', () => {
  const authSrc = readSrc('src/context/AuthContext.tsx');
  const adminCheck = authSrc.indexOf('checkIsActiveAdmin()');
  const providerCheck = authSrc.lastIndexOf('fetchProviderMemberships(activeUser.id)');
  const autoProvision = authSrc.indexOf('ensureCitizenProfile({');
  assert.ok(adminCheck >= 0 && providerCheck > adminCheck && autoProvision > providerCheck);
  assert.doesNotMatch(authSrc, /googleCitizenIntent|authProvider === 'google'/);
  assert.match(authSrc, /applicationRes\.data\.application_status/);
  assert.match(authSrc, /provider_suspended/);
  assert.match(authSrc, /role_conflict/);
  assert.match(authSrc, /fetchOwnProviderApplication\(\)/);
  assert.match(readSrc('src/services/supabaseService.ts'), /\.eq\('user_id', userId\);/);
  assert.match(authSrc, /accountType === 'citizen'/);
});

test('ProviderPortalPage keeps single unified portal and restricts admin actions to organization_admin', () => {
  const providerSrc = readSrc('src/pages/ProviderPortalPage.tsx');

  // Providers must never call super_admin RPCs
  assert.equal(providerSrc.includes('rpcProposeAppointmentPrice'), false);
  assert.equal(providerSrc.includes('rpcConfirmAppointment'), false);

  // organization_admin gating for respond_to_appointment and staff directory fetch
  assert.match(providerSrc, /const isOrgAdmin = memberRole === 'organization_admin'/);
  assert.match(providerSrc, /if\s*\(!isOrgAdmin\)\s*return;/);
  assert.match(providerSrc, /isOrgAdmin\s*\?\s*fetchProviderStaffMembers\(orgId\)/);
  const serviceSrc = readSrc('src/services/supabaseService.ts');
  assert.match(serviceSrc, /\.rpc\('get_provider_org_staff',\s*\{\s*p_organization_id:/);
  assert.doesNotMatch(serviceSrc, /\.from\('organization_members'\)\s*\n\s*\.select\('id, organization_id, user_id, member_role, active, created_at'\)\s*\n\s*\.eq\('organization_id'/);
});

test('AdminPortalPage isolates super_admin pricing/confirm controls and keeps auditor strictly read-only', () => {
  const adminSrc = readSrc('src/pages/AdminPortalPage.tsx');

  assert.match(adminSrc, /const isSuperAdmin = adminRole === 'super_admin'/);
  assert.match(adminSrc, /const isAuditor = adminRole === 'auditor'/);

  // Only the provider-first referral workflow may propose prices or confirm appointments.
  assert.doesNotMatch(adminSrc, /handleSendBookingOffer|handleConfirmCitizenBooking|rpcAdminSendBookingOffer/);
  assert.match(adminSrc, /const handleProposePrice = async \(ticketId: string\) => \{\s*if \(!isSuperAdmin\) return;/);
  assert.match(adminSrc, /const handleConfirmAppointment = async \(ticketId: string\) => \{\s*if \(!isSuperAdmin\) return;/);

  // Audit & providers/services restricted to super_admin or auditor
  assert.match(adminSrc, /const canSeeProvidersAndServices = adminRole === 'super_admin' \|\| adminRole === 'auditor'/);
  assert.match(adminSrc, /const canSeeAudit = adminRole === 'super_admin' \|\| adminRole === 'auditor'/);
});

test('App routes guard /dashboard, /dashboard/citizen, /portal/provider, and /admin behind RouteGuard', () => {
  const appSrc = readSrc('src/App.tsx');
  assert.match(appSrc, /case '\/dashboard':\s*case '\/dashboard\/citizen':[\s\S]*?<RouteGuard requiredRole="citizen">/);
  assert.match(appSrc, /case '\/portal\/provider':[\s\S]*?<RouteGuard requiredRole="provider">/);
  assert.match(appSrc, /case '\/admin':[\s\S]*?<RouteGuard requiredRole="admin">/);
});

test('citizen dashboard and shared data queries never fetch or render internal notes', () => {
  const citizenSrc = readSrc('src/pages/CitizenDashboardPage.tsx');
  const serviceSrc = readSrc('src/services/supabaseService.ts');
  assert.equal(citizenSrc.includes('organization_response_notes'), false);
  assert.equal(citizenSrc.includes('{h.notes'), false);
  assert.doesNotMatch(serviceSrc, /\.select\([^)]*(?:organization_response_notes|\bnotes\b)/);
});

test('internal appointment notes are available only through the role-checked RPC', () => {
  const serviceSrc = readSrc('src/services/supabaseService.ts');
  const rpcStart = serviceSrc.indexOf("client.rpc('get_authorized_appointment_notes'");
  assert.ok(rpcStart >= 0);
  assert.match(serviceSrc, /fetchAuthorizedAppointmentNotes/);
  assert.match(serviceSrc, /get_authorized_appointment_notes/);
  const citizenSrc = readSrc('src/pages/CitizenDashboardPage.tsx');
  assert.equal(citizenSrc.includes('fetchAuthorizedAppointmentNotes'), false);
});

test('Password recovery uses Neon Auth clickable reset links with a single-use token, never an OTP entry screen', () => {
  const authSrc = readSrc('src/pages/AuthPage.tsx');
  const clientSrc = readSrc('src/lib/backendClient.ts');
  assert.match(authSrc, /requestNeonPasswordReset\(recEmail\.trim\(\), redirectTo\.toString\(\)\)/);
  assert.match(clientSrc, /request-password-reset/);
  assert.match(authSrc, /\/auth\/reset-password/);
  assert.match(authSrc, /redirectTo\.searchParams\.set\('portal', portalEntry\)/);
  assert.match(authSrc, /params\.get\('token'\)/);
  assert.match(authSrc, /completePasswordReset\(resetToken, recPassword\)/);
  assert.equal(authSrc.includes('updateUser({ password'), false);
  assert.match(clientSrc, /resetPassword\(\{ token, newPassword \}\)/);
  assert.match(authSrc, /minimumPasswordLength/);
  assert.equal(authSrc.slice(authSrc.indexOf('/* PASSWORD RECOVERY */')).includes('verifyOtp'), false);
  assert.equal(authSrc.includes('recOtp'), false);
  assert.equal(authSrc.includes('rec-otp'), false);
  assert.equal(authSrc.includes('sendRecoveryOtpButton'), false);
  assert.match(authSrc, /params\.get\('error'\)/);
  for (const language of ['en', 'rw', 'fr']) {
    const dictionary = readSrc(`src/translations/${language}.ts`);
    assert.match(dictionary, /sendRecoveryLinkButton/);
    assert.match(dictionary, /recoveryEmailSent/);
  }
});

test('Official Project Conqueror logo asset is used across shared navigation and auth', () => {
  const brandSrc = readSrc('src/components/BrandMark.tsx');
  const headerSrc = readSrc('src/components/Header.tsx');
  const footerSrc = readSrc('src/components/Footer.tsx');
  const authSrc = readSrc('src/pages/AuthPage.tsx');
  const htmlSrc = readSrc('index.html');
  assert.match(brandSrc, /PROJECT_CONQUEROR_LOGO_SRC = '\/assets\/aistudio\/Project_Conqueror_Logo_f90cbbdb\.png'/);
  assert.match(brandSrc, /export function BrandLogo/);
  assert.match(headerSrc, /<BrandLogo/);
  assert.match(footerSrc, /<BrandLogo/);
  assert.match(authSrc, /<BrandLogo/);
  assert.match(htmlSrc, /href="\/assets\/aistudio\/Project_Conqueror_Logo_f90cbbdb\.png"/);
  assert.match(htmlSrc, /apple-touch-icon/);
});

test('Header keeps navigation available on tablet widths as well as mobile and desktop', () => {
  const headerSrc = readSrc('src/components/Header.tsx');

  // Desktop links/actions appear at lg; the collapsible navigation remains available below lg.
  assert.match(headerSrc, /aria-label=\{t\.nav\.primaryNavigation\} className="hidden lg:flex/);
  assert.match(headerSrc, /aria-label=\{t\.nav\.mobileNavigation\} className="flex flex-col gap-2"/);
  assert.match(headerSrc, /className="hidden lg:flex items-center gap-3 shrink-0"/);
  assert.match(headerSrc, /className="inline-flex h-10 w-10[^"]* lg:hidden shrink-0"/);
  assert.match(headerSrc, /className="border-t border-border bg-card px-4 py-4 lg:hidden"/);
  assert.doesNotMatch(headerSrc, /md:hidden/);
});

test('Homepage images are imported so Vite includes them in the production bundle', () => {
  const homeSrc = readSrc('src/pages/HomePage.tsx');
  assert.match(homeSrc, /import heroImage from '\.\.\/assets\/images\/rwanda_student_smartphone_[^']+\.jpg'/);
  assert.match(homeSrc, /import communityImage from '\.\.\/assets\/images\/rwanda_community_dialogue_[^']+\.jpg'/);
  assert.match(homeSrc, /import healthcareImage from '\.\.\/assets\/images\/rwanda_healthcare_listening_[^']+\.jpg'/);
  assert.doesNotMatch(homeSrc, /['"]\/src\/assets\/images\//);
});

test('Citizen referral sharing requires explicit consent and can be declined before provider access', () => {
  const citizenSrc = readSrc('src/pages/CitizenDashboardPage.tsx');
  const serviceSrc = readSrc('src/services/supabaseService.ts');
  const migration = readSrc('supabase/migrations/20261217013231_complete_referral_workflow.sql');

  assert.match(citizenSrc, /ticket\.status === 'Draft'/);
  assert.match(citizenSrc, /checked=\{Boolean\(consentChecks\[ticket\.id\]\)\}/);
  assert.match(citizenSrc, /if \(!consentChecks\[ticketId\]\)/);
  assert.match(citizenSrc, /rpcGrantReferralConsent\(ticketId, profileLang\)/);
  assert.match(citizenSrc, /rpcDeclineReferralConsent\(ticketId\)/);
  assert.match(serviceSrc, /\.rpc\('grant_referral_consent'/);
  assert.match(serviceSrc, /\.rpc\('decline_referral_consent'/);
  assert.match(migration, /create or replace function public\.create_appointment_ticket/);
  assert.match(migration, /create or replace function public\.grant_referral_consent/);
  assert.match(migration, /private\.create_appointment_sent_notifications\(p_ticket_id\)/);
  assert.match(migration, /create or replace function public\.decline_referral_consent/);
  assert.match(migration, /revoke all on function public\.grant_referral_consent\(uuid, text\) from public, anon/);
});

test('provider proposes appointment first, then admin proposes price and confirms after citizen acceptance', () => {
  const adminSrc = readSrc('src/pages/AdminPortalPage.tsx');
  const citizenSrc = readSrc('src/pages/CitizenDashboardPage.tsx');
  const providerSrc = readSrc('src/pages/ProviderPortalPage.tsx');
  const serviceSrc = readSrc('src/services/supabaseService.ts');
  const migration = readSrc('neon/migrations/20261222020000_provider_schedule_before_admin_price.sql').toLowerCase();

  assert.doesNotMatch(adminSrc, /fetchAdminBookingOffers|rpcAdminSendBookingOffer|handleSendBookingOffer|Send proposal to citizen/);
  assert.doesNotMatch(citizenSrc, /fetchCitizenBookingOffers|rpcCitizenDecideBookingOffer|bookingOffers/);
  assert.match(providerSrc, /ticket\.status === 'Received by organization' && ticket\.price_decision === 'Pending'/);
  assert.match(adminSrc, /ticket\.status === 'Received by organization' \|\| ticket\.status === 'Price change requested'[\s\S]*ticket\.organization_response === 'Approved'/);
  assert.match(adminSrc, /rpcProposeAppointmentPrice/);
  assert.match(adminSrc, /rpcConfirmAppointment/);
  assert.match(citizenSrc, /rpcDecideAppointmentPrice/);
  assert.match(serviceSrc, /\.rpc\('schedule_appointment'/);
  assert.match(serviceSrc, /\.rpc\('propose_appointment_price'/);
  assert.match(serviceSrc, /\.rpc\('decide_appointment_price'/);
  assert.match(serviceSrc, /\.rpc\('confirm_appointment'/);
  assert.match(migration, /t\.status = 'received by organization'/);
  assert.match(migration, /t\.proposed_appointment_at is not null/);
  assert.match(migration, /status = 'awaiting citizen price approval'/);
});

test('Provider referral summaries are returned only through the consent- and organisation-checked RPC', () => {
  const providerSrc = readSrc('src/pages/ProviderPortalPage.tsx');
  const serviceSrc = readSrc('src/services/supabaseService.ts');
  const migration = readSrc('supabase/migrations/20261217013231_complete_referral_workflow.sql');

  assert.match(providerSrc, /fetchProviderReferralDetails\(ticket\.id\)/);
  assert.match(providerSrc, /referralDetails\[ticket\.id\]\.request_description/);
  assert.match(providerSrc, /isOrgAdmin && ticket\.status === 'Sent to organization'/);
  assert.match(serviceSrc, /\.rpc\('get_provider_referral_details'/);
  assert.match(migration, /create or replace function public\.get_provider_referral_details/);
  assert.match(migration, /om\.member_role = 'organization_admin'/);
  assert.match(migration, /c\.consent_given is true/);
  assert.match(migration, /o\.verified is true/);
  assert.match(migration, /revoke all on function public\.get_provider_referral_details\(uuid\) from public, anon/);
  assert.doesNotMatch(migration, /password\s*[:=]\s*['"][^'"]+['"]/i);
});

test('Appointment confirmation requires provider approval, citizen price acceptance and active consent', () => {
  const migration = readSrc('supabase/migrations/20261217013231_complete_referral_workflow.sql');
  const confirmStart = migration.indexOf('create or replace function public.confirm_appointment(');
  const confirmEnd = migration.indexOf('$function$;', confirmStart);
  const confirmSql = migration.slice(confirmStart, confirmEnd);

  assert.match(confirmSql, /t\.price_decision = 'Accepted'/);
  assert.match(confirmSql, /t\.organization_response = 'Approved'/);
  assert.match(confirmSql, /v_old_status <> 'Awaiting appointment confirmation'/);
  assert.match(confirmSql, /c\.consent_given is true/);
  assert.match(confirmSql, /status = 'Confirmed'/);
  assert.match(confirmSql, /appointment_confirmed/);
});

test('Referral workflow notification copy is localized for English, Kinyarwanda and French', () => {
  const en = readSrc('src/translations/en.ts');
  const rw = readSrc('src/translations/rw.ts');
  const fr = readSrc('src/translations/fr.ts');
  for (const key of [
    'referral_consent_requested',
    'referral_consent_granted',
    'referral_consent_declined',
    'referral_sent_to_provider',
    'provider_response_approved',
    'provider_response_rejected',
    'appointment_price_proposed',
    'citizen_accepted_price',
    'citizen_declined_price',
    'appointment_confirmed',
  ]) {
    assert.match(en, new RegExp(key));
    assert.match(rw, new RegExp(key));
    assert.match(fr, new RegExp(key));
  }
  assert.match(readSrc('src/translations/index.ts'), /getNotificationCopy/);
  assert.match(readSrc('src/pages/CitizenDashboardPage.tsx'), /getNotificationCopy\(n\.notification_type/);
  assert.match(readSrc('src/pages/ProviderPortalPage.tsx'), /getNotificationCopy\(n\.notification_type/);
  assert.match(readSrc('src/pages/AdminPortalPage.tsx'), /getNotificationCopy\(notification\.notification_type/);
});


test('Project Conqueror administrator access is restricted to the exact two-email allowlist', () => {
  const migration = readSrc('supabase/migrations/20261217013321_two_identity_admin_allowlist.sql');
  const authSrc = readSrc('src/context/AuthContext.tsx');
  const serviceSrc = readSrc('src/services/supabaseService.ts');
  const inviteFn = readSrc('supabase/functions/invite-allowlisted-admin/index.ts');

  assert.match(migration, /ganzakenny2006boo@gmail\.com/);
  assert.match(migration, /lobbyq42@gmail\.com/);
  assert.match(migration, /create table if not exists private\.admin_email_allowlist/);
  assert.match(migration, /create or replace function private\.is_authorized_admin/);
  assert.match(migration, /create or replace function public\.is_active_admin/);
  assert.match(migration, /create or replace function public\.is_allowlisted_admin_identity/);
  assert.match(migration, /before insert or update of user_id, active, admin_role, must_change_password/);
  assert.match(migration, /new\.invited_at is null/);
  assert.match(migration, /am\.must_change_password is true\s+and am\.active is false/);
  assert.match(authSrc, /checkIsAllowlistedAdminIdentity\(\)/);
  assert.match(authSrc, /setMustChangeAdminPassword\(true\)/);
  assert.match(serviceSrc, /rpc\('is_allowlisted_admin_identity'\)/);
  assert.match(inviteFn, /const allowedAdmins = new Set/);
  assert.match(inviteFn, /caller\.rpc\("is_active_admin"\)/);
  assert.match(inviteFn, /inviteUserByEmail/);
});

test('Initial administrator password setup is forced and performed only by a trusted server function', () => {
  const appSrc = readSrc('src/App.tsx');
  const pageSrc = readSrc('src/pages/AdminPasswordSetupPage.tsx');
  const authPageSrc = readSrc('src/pages/AuthPage.tsx');
  const backendClient = readSrc('src/lib/backendClient.ts');
  const neonMigration = readSrc('neon/migrations/0001_project_conqueror_baseline.sql');

  assert.match(appSrc, /accountKind === 'admin' && mustChangeAdminPassword/);
  assert.match(pageSrc, /functions\.invoke\('complete-admin-password-setup'/);
  assert.match(authPageSrc, /minLength=\{portalEntry === 'admin' \? 12 : 8\}/);
  assert.match(authPageSrc, /completePasswordReset\(resetToken, recPassword\)/);
  assert.match(backendClient, /if \(name === 'complete-admin-password-setup'\)/);
  assert.match(backendClient, /client\.rpc\('complete_admin_password_setup'\)/);
  assert.match(neonMigration, /create or replace function public\.complete_admin_password_setup/i);
  assert.match(neonMigration, /password_setup_started_at/);
  assert.doesNotMatch(backendClient, /console\.log\([^)]*password/i);
  assert.doesNotMatch(neonMigration, /password\s*[:=]\s*['"][^'"]+['"]/i);
});


test('Neon provider staff invitations require organisation-admin authority and explicit recipient acceptance', () => {
  const migration = readSrc('neon/migrations/0001_project_conqueror_baseline.sql');
  const invitationPage = readSrc('src/pages/ProviderInvitationsPage.tsx');
  const backendClient = readSrc('src/lib/backendClient.ts');
  const providerSrc = readSrc('src/pages/ProviderPortalPage.tsx');
  const authSrc = readSrc('src/context/AuthContext.tsx');
  const appSrc = readSrc('src/App.tsx');

  assert.match(migration, /create or replace function public\.create_provider_staff_invitation/i);
  assert.match(migration, /member_role\s*=\s*'organization_admin'/i);
  assert.match(migration, /p_member_role not in \('doctor','staff'\)/);
  assert.match(migration, /get_my_provider_staff_invitations/i);
  assert.match(migration, /accept_provider_staff_invitation/i);
  assert.match(migration, /decline_provider_staff_invitation/i);
  assert.match(migration, /cancel_provider_staff_invitation/i);
  assert.match(backendClient, /create_provider_staff_invitation/);
  assert.match(providerSrc, /sendProviderStaffInvitation/);
  assert.match(providerSrc, /fetchProviderOrgStaffInvitations/);
  assert.match(invitationPage, /acceptProviderStaffInvitation/);
  assert.match(invitationPage, /declineProviderStaffInvitation/);
  assert.doesNotMatch(invitationPage, /complete-provider-staff-password-setup/);
  assert.match(authSrc, /checkHasMyProviderStaffInvitations\(\)/);
  assert.match(appSrc, /case '\/provider\/invitations'/);
});
test('Provider staff invitation notifications have English, Kinyarwanda and French copy', () => {
  for (const file of ['src/translations/en.ts','src/translations/rw.ts','src/translations/fr.ts']) {
    const src = readSrc(file);
    assert.match(src, /provider_staff_invitation:/);
    assert.match(src, /provider_staff_invitation_accepted:/);
    assert.match(src, /provider_staff_invitation_declined:/);
  }
});
