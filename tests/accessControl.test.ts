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

test('AuthPage enables verified email/password citizen signup and does not use OTP signup', () => {
  const authSrc = readSrc('src/pages/AuthPage.tsx');
  assert.match(authSrc, /client\.auth\.signUp\(/);
  assert.match(authSrc, /emailRedirectTo:/);
  assert.match(authSrc, /account_type: 'citizen'/);
  assert.match(authSrc, /pc_google_citizen_intent/);
  assert.match(authSrc, /regPassword\.length < 8/);
  assert.match(authSrc, /regPassword !== regConfirmPassword/);
  assert.equal(authSrc.includes('client.auth.signInWithOtp'), false);
  assert.equal(authSrc.includes('reg-email-disabled'), false);
  assert.equal(authSrc.includes('registrationBlockedTitle'), false);
  assert.match(authSrc, /const entryPointList: PortalEntryPoint\[\] = \['citizen', 'provider', 'admin'\]/);
});

test('AuthContext auto-provisions Google/email citizens only after admin and provider role checks', () => {
  const authSrc = readSrc('src/context/AuthContext.tsx');
  const adminCheck = authSrc.indexOf('checkIsActiveAdmin()');
  const providerCheck = authSrc.indexOf('fetchProviderMemberships(activeUser.id)');
  const autoProvision = authSrc.indexOf('ensureCitizenProfile({');
  assert.ok(adminCheck >= 0 && providerCheck > adminCheck && autoProvision > providerCheck);
  assert.match(authSrc, /authProvider === 'google' && googleCitizenIntent/);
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

  // Mutation handlers guard by role
  assert.match(adminSrc, /const handleSendToOrganization = async \(ticketId: string\) => \{\s*if \(isAuditor\) return;/);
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

test('Password recovery requires a six-digit Supabase recovery OTP before password update', () => {
  const authSrc = readSrc('src/pages/AuthPage.tsx');
  assert.match(authSrc, /resetPasswordForEmail\(recEmail\.trim\(\)/);
  assert.match(authSrc, /isUnknownAccount/);
  assert.match(authSrc, /recoveryEmailSent/);
  assert.match(authSrc, /type: 'recovery'/);
  assert.match(authSrc, /if \(!\/\^\\d\{6\}\$\/\.test\(recOtp\)\)/);
  assert.match(authSrc, /markRecoverySession\(true\)/);
  assert.match(authSrc, /if \(!isRecoverySession\)/);
  assert.match(authSrc, /client\.auth\.updateUser\(\{ password: recPassword \}\)/);
  assert.match(authSrc, /setResendSeconds\(60\)/);
  assert.match(authSrc, /recStep === 3/);
  assert.match(authSrc, /recStep === 4/);
  assert.match(authSrc, /recoverySessionData\.session/);
});

test('Official Project Conqueror logo assets and wordmark are used across shared navigation and auth', () => {
  const brandSrc = readSrc('src/components/BrandMark.tsx');
  const headerSrc = readSrc('src/components/Header.tsx');
  const footerSrc = readSrc('src/components/Footer.tsx');
  const authSrc = readSrc('src/pages/AuthPage.tsx');
  const htmlSrc = readSrc('index.html');
  assert.match(brandSrc, /#005456/);
  assert.match(brandSrc, /#F5AD32/);
  assert.match(brandSrc, /BrandWordmark/);
  assert.match(headerSrc, /BrandWordmark/);
  assert.match(footerSrc, /BrandWordmark/);
  assert.match(authSrc, /BrandWordmark/);
  assert.match(readSrc('public/project-conqueror-logo.svg'), /CONQUEROR/);
  assert.match(readSrc('public/favicon.svg'), /#F5AD32/);
  assert.match(htmlSrc, /href="\/favicon\.svg"/);
});

test('Header keeps navigation available on tablet widths as well as mobile and desktop', () => {
  const headerSrc = readSrc('src/components/Header.tsx');

  // Desktop links/actions appear at lg; the collapsible navigation remains available below lg.
  assert.match(headerSrc, /aria-label="Primary navigation" className="hidden lg:flex/);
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
