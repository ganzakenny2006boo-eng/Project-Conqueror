import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const migration = read('supabase/migrations/20261217013241_fk_indexes_and_rls_initplan.sql');

test('database hardening migration adds exactly the 14 missing FK indexes', () => {
  const expected = [
    'idx_account_notifications_request_id',
    'idx_appointment_ticket_history_changed_by',
    'idx_appointment_tickets_created_by',
    'idx_audit_logs_actor_id',
    'idx_consent_records_citizen_id',
    'idx_consent_records_organization_id',
    'idx_consent_records_request_id',
    'idx_notifications_citizen_id',
    'idx_notifications_request_id',
    'idx_request_status_history_changed_by',
    'idx_request_status_history_request_id',
    'idx_requests_citizen_id',
    'idx_requests_service_id',
    'idx_services_organization_id',
  ];
  const found = [...migration.matchAll(/create index if not exists (idx_[a-z0-9_]+)/g)].map((m) => m[1]);
  assert.equal(found.length, 14);
  assert.deepEqual(found.sort(), [...expected].sort());
  assert.equal((migration.match(/create index if not exists/g) ?? []).length, 14);
});

test('RLS optimisation changes only the eight identified citizen-owned policies', () => {
  const expected = [
    '"Citizens can create their own profile"',
    '"Citizens can update their own profile"',
    '"Citizens can view their own profile"',
    '"Citizens can view their own consent records"',
    '"Citizens can view their own notifications"',
    '"Citizens can view their own request history"',
    '"Citizens can submit their own requests"',
    '"Citizens can view their own requests"',
  ];
  const found = [...migration.matchAll(/alter policy ("[^"]+")/g)].map((m) => m[1]);
  assert.equal(found.length, 8);
  assert.deepEqual(found.sort(), [...expected].sort());
  assert.equal(migration.includes('drop policy'), false);
  assert.equal(migration.includes('create policy'), false);
  assert.match(migration, /with check \(\(select auth\.uid\(\)\) = id\)/);
  assert.match(migration, /requests\.citizen_id = \(select auth\.uid\(\)\)/);
});

test('consent remains the only route that dispatches a citizen referral to a provider', () => {
  const workflow = read('supabase/migrations/20261217013231_complete_referral_workflow.sql');
  const consentStart = workflow.indexOf('create or replace function public.grant_referral_consent');
  const consentEnd = workflow.indexOf('$function$;', consentStart);
  const consentBody = workflow.slice(consentStart, consentEnd);
  assert.ok(consentStart >= 0 && consentEnd > consentStart);
  assert.match(consentBody, /t\.citizen_id = v_user_id/);
  assert.match(consentBody, /t\.status = 'Draft'/);
  assert.match(consentBody, /insert into public\.consent_records/);
  assert.match(consentBody, /private\.create_appointment_sent_notifications\(p_ticket_id\)/);
  assert.match(workflow, /create or replace function public\.decline_referral_consent/);
});

test('citizen, provider and administrator boundaries remain explicit in referral RPCs', () => {
  const workflow = read('supabase/migrations/20261217013231_complete_referral_workflow.sql');
  assert.match(workflow, /t\.citizen_id = v_user_id/);
  assert.match(workflow, /om\.organization_id = v_organization_id/);
  assert.match(workflow, /om\.member_role = 'organization_admin'/);
  assert.match(workflow, /admin_role in \('super_admin', 'coordinator', 'support_officer'\)/);
  assert.match(workflow, /admin_role = 'super_admin'/);
  assert.match(workflow, /revoke all on function public\.get_provider_referral_details\(uuid\) from public, anon/);
});

test('private appointment notes are not exposed to citizens or broad table queries', () => {
  const citizen = read('src/pages/CitizenDashboardPage.tsx');
  const service = read('src/services/supabaseService.ts');
  const provider = read('src/pages/ProviderPortalPage.tsx');
  const en = read('src/translations/en.ts');
  const rw = read('src/translations/rw.ts');
  const fr = read('src/translations/fr.ts');
  assert.equal(citizen.includes('organization_response_notes'), false);
  assert.equal(citizen.includes('fetchAuthorizedAppointmentNotes'), false);
  assert.doesNotMatch(service, /\.select\([^)]*(?:organization_response_notes|\bnotes\b)/);
  assert.match(service, /get_authorized_appointment_notes/);
  assert.match(provider, /t\.providerPortal\.respondForm\.notesLabel/);
  assert.match(en, /Internal provider notes \(not shared with the citizen\)/);
  assert.match(rw, /ntizisangizwa umuturage/);
  assert.match(fr, /non communiquées au citoyen/);
});

test('appointment confirmation requires provider approval, citizen price acceptance and active consent', () => {
  const workflow = read('supabase/migrations/20261217013231_complete_referral_workflow.sql');
  const start = workflow.indexOf('create or replace function public.confirm_appointment(');
  const end = workflow.indexOf('$function$;', start);
  const body = workflow.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(body, /t\.price_decision = 'Accepted'/);
  assert.match(body, /t\.organization_response = 'Approved'/);
  assert.match(body, /c\.consent_given is true/);
  assert.match(body, /status = 'Confirmed'/);
  assert.match(body, /appointment_confirmed/);
});

test('provider referral details checks consent and membership in the same statement as the data read', () => {
  const workflow = read('supabase/migrations/20261217013231_complete_referral_workflow.sql');
  const start = workflow.indexOf('create or replace function public.get_provider_referral_details');
  const end = workflow.indexOf('$function$;', start);
  const body = workflow.slice(start, end);
  const returnQuery = body.indexOf('return query');
  assert.ok(start >= 0 && end > start && returnQuery >= 0);
  assert.match(body.slice(returnQuery), /exists \(\s*select 1 from public\.organization_members/s);
  assert.match(body.slice(returnQuery), /exists \(\s*select 1 from public\.consent_records/s);
  assert.match(body.slice(returnQuery), /cr\.withdrawn_at is null/);
  assert.match(body.slice(returnQuery), /if not found then[\s\S]*not authorised to view this referral summary/i);
  assert.equal(body.slice(0, returnQuery).includes('if not exists'), false);
});

test('provider, citizen and administrator workflow actions lock active consent against concurrent withdrawal', () => {
  const workflow = read('supabase/migrations/20261217013231_complete_referral_workflow.sql');
  const functions = [
    'respond_to_appointment',
    'decide_appointment_price',
    'propose_appointment_price',
    'confirm_appointment',
  ];
  for (const name of functions) {
    const start = workflow.indexOf(`create or replace function public.${name}(`);
    const end = workflow.indexOf('$function$;', start);
    const body = workflow.slice(start, end);
    assert.ok(start >= 0 && end > start, `missing function: ${name}`);
    assert.match(body, /perform 1 from public\.consent_records c[\s\S]*?for update/i, `${name} must lock the active consent row`);
    assert.match(body, /if not found then[\s\S]*active citizen consent is required/i, `${name} must fail closed if consent is withdrawn`);
  }
});


test('consent withdrawal uses an audited RPC and cancels active referral tickets', () => {
  const workflow = read('supabase/migrations/20261217013231_complete_referral_workflow.sql');
  const start = workflow.indexOf('create or replace function public.withdraw_referral_consent');
  const end = workflow.indexOf('$function$;', start);
  const body = workflow.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(body, /c\.citizen_id = v_user_id/);
  assert.match(body, /for update/i);
  assert.match(body, /set consent_given = false[\s\S]*withdrawn_at = pg_catalog\.now\(\)/i);
  assert.match(body, /set status = 'Cancelled'/);
  assert.match(body, /referral_consent_withdrawn/);
  assert.match(body, /referral_consent_withdrawn', 'consent_record'/);
  assert.match(workflow, /revoke update \(consent_given, withdrawn_at\)[\s\S]*from public, anon, authenticated/i);
  const service = read('src/services/supabaseService.ts');
  assert.match(service, /rpc\('withdraw_referral_consent'/);
  assert.doesNotMatch(service, /\.from\('consent_records'\)[\s\S]{0,200}\.update\(/);
});

test('legacy referral-send RPC is restricted to active coordinators and consented verified referrals', () => {
  const workflow = read('supabase/migrations/20261217013231_complete_referral_workflow.sql');
  const start = workflow.indexOf('create or replace function public.send_appointment_to_organization');
  const end = workflow.indexOf('$function$;', start);
  const body = workflow.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(body, /am\.admin_role in \('super_admin', 'coordinator', 'support_officer'\)/);
  assert.match(body, /am\.active is true/);
  assert.match(body, /o\.verified is true/);
  assert.match(body, /c\.consent_given is true/);
  assert.match(body, /c\.consented_at is not null/);
  assert.match(body, /c\.withdrawn_at is null/);
});

test('price acceptance and confirmation require a currently verified provider with an active administrator', () => {
  const workflow = read('supabase/migrations/20261217013231_complete_referral_workflow.sql');
  for (const name of ['propose_appointment_price', 'decide_appointment_price', 'confirm_appointment']) {
    const start = workflow.indexOf(`create or replace function public.${name}(`);
    const end = workflow.indexOf('$function$;', start);
    const body = workflow.slice(start, end);
    assert.ok(start >= 0 && end > start, `missing function: ${name}`);
    assert.match(body, /join public\.organizations o on o\.id = t\.organization_id and o\.verified is true/);
    assert.match(body, /om\.member_role = 'organization_admin'/);
    assert.match(body, /om\.active is true/);
  }
});


test('provider receives a readable generic withdrawal notice after referral access is revoked', () => {
  const workflow = read('supabase/migrations/20261217013231_complete_referral_workflow.sql');
  const start = workflow.indexOf('create or replace function public.withdraw_referral_consent');
  const end = workflow.indexOf('$function$;', start);
  const body = workflow.slice(start, end);
  assert.match(body, /recipient_user_id, appointment_ticket_id, request_id/);
  assert.match(body, /om\.user_id, v_ticket\.id, v_request_id/);
  assert.match(body, /referral_consent_withdrawn/);
  const policyStart = workflow.indexOf('create policy "organization_admins_read_referral_consent_withdrawal_notifications"');
  const policyEnd = workflow.indexOf(';', policyStart);
  const policy = workflow.slice(policyStart, policyEnd);
  assert.ok(policyStart >= 0 && policyEnd > policyStart);
  assert.match(policy, /notification_type = 'referral_consent_withdrawn'/);
  assert.match(policy, /private\.organization_can_read_withdrawal_notification\(appointment_ticket_id\)/);
  const helperStart = workflow.indexOf('create or replace function private.organization_can_read_withdrawal_notification');
  const helperEnd = workflow.indexOf('$function$;', helperStart);
  const helper = workflow.slice(helperStart, helperEnd);
  assert.match(helper, /security definer/);
  assert.match(helper, /auth\.uid\(\) is not null/);
  assert.match(helper, /t\.status = 'Cancelled'/);
  assert.match(workflow, /t\.status = 'Cancelled'/);
  assert.match(workflow, /t\.status = 'Cancelled'/);
});


test('consent withdrawal revokes all active consent rows for the same request and provider', () => {
  const workflow = read('supabase/migrations/20261217013231_complete_referral_workflow.sql');
  const start = workflow.indexOf('create or replace function public.withdraw_referral_consent');
  const end = workflow.indexOf('$function$;', start);
  const body = workflow.slice(start, end);
  assert.match(body, /where citizen_id = v_user_id[\s\S]*request_id = v_request_id[\s\S]*organization_id = v_organization_id[\s\S]*consent_given is true[\s\S]*withdrawn_at is null/i);
});


test('provider reschedule requests have a consent-gated administrator reopen path', () => {
  const workflow = read('supabase/migrations/20261217013231_complete_referral_workflow.sql');
  const start = workflow.indexOf('create or replace function public.reopen_rescheduled_referral');
  const end = workflow.indexOf('$function$;', start);
  const body = workflow.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(body, /admin_role in \('super_admin', 'coordinator', 'support_officer'\)/);
  assert.match(body, /t\.status = 'Reschedule requested'/);
  assert.match(body, /t\.organization_response = 'Reschedule requested'/);
  assert.match(body, /join public\.requests\s+r\s+on\s+r\.id = t\.request_id\s+and\s+r\.citizen_id = t\.citizen_id/);
  assert.match(body, /perform 1 from public\.consent_records[\s\S]*for update/);
  assert.match(body, /set status = 'Sent to organization'[\s\S]*organization_response = 'Pending'/);
  assert.match(body, /referral_resubmitted_after_reschedule/);
  const admin = read('src/pages/AdminPortalPage.tsx');
  assert.match(admin, /ticket\.status === 'Reschedule requested'/);
  assert.match(admin, /rpcReopenRescheduledReferral/);
});


test('provider proposes the appointment before the administrator proposes a price', () => {
  const migration = read('neon/migrations/20261222020000_provider_schedule_before_admin_price.sql').toLowerCase();
  const changeMigration = read('neon/migrations/20261222030000_citizen_price_change_request.sql').toLowerCase();
  const accessMigration = read('supabase/migrations/20261217024906_provider_appointment_scheduling.sql');
  const workflow = read('supabase/migrations/20261217013231_complete_referral_workflow.sql').toLowerCase();
  const scheduleStart = migration.indexOf('create or replace function public.schedule_appointment');
  const scheduleEnd = migration.indexOf('$function$;', scheduleStart);
  const schedule = migration.slice(scheduleStart, scheduleEnd);
  assert.ok(scheduleStart >= 0 && scheduleEnd > scheduleStart);
  assert.match(schedule, /p_proposed_appointment_at <= pg_catalog\.now\(\)/);
  assert.match(schedule, /o\.verified is true/);
  assert.match(schedule, /om\.user_id = v_user_id/);
  assert.match(schedule, /om\.member_role = 'organization_admin'/);
  assert.match(schedule, /om\.active is true/);
  assert.match(schedule, /t\.status = 'received by organization'/);
  assert.match(schedule, /t\.price_decision = 'pending'/);
  assert.match(schedule, /t\.organization_response = 'approved'/);
  assert.match(schedule, /c\.consent_given is true[\s\S]*c\.withdrawn_at is null[\s\S]*for update/);
  assert.match(accessMigration, /revoke all on function public\.schedule_appointment\(uuid, timestamptz, text\) from public, anon/);
  assert.match(accessMigration, /grant execute on function public\.schedule_appointment\(uuid, timestamptz, text\) to authenticated/);

  const priceStart = changeMigration.indexOf('create or replace function public.propose_appointment_price');
  const priceEnd = changeMigration.indexOf('$function$;', priceStart);
  const price = changeMigration.slice(priceStart, priceEnd);
  assert.ok(priceStart >= 0 && priceEnd > priceStart);
  assert.match(price, /t\.proposed_appointment_at is not null/);
  assert.match(price, /t\.appointment_location/);
  assert.match(price, /v_old_status not in \('received by organization', 'price change requested'\)/);

  const confirmStart = workflow.indexOf('create or replace function public.confirm_appointment');
  const confirmEnd = workflow.indexOf('$function$;', confirmStart);
  const confirm = workflow.slice(confirmStart, confirmEnd);
  assert.ok(confirmStart >= 0 && confirmEnd > confirmStart);
  assert.match(confirm, /v_proposed_at is null/);
  assert.match(confirm, /p_confirmed_at is distinct from v_proposed_at/);
  assert.match(confirm, /pg_catalog\.btrim\(p_location\) is distinct from v_proposed_location/);
  assert.match(confirm, /set confirmed_appointment_at = v_proposed_at/);

  const provider = read('src/pages/ProviderPortalPage.tsx');
  const admin = read('src/pages/AdminPortalPage.tsx');
  const service = read('src/services/supabaseService.ts');
  assert.match(provider, /rpcScheduleAppointment/);
  assert.match(provider, /ticket\.status === 'Received by organization' && ticket\.price_decision === 'Pending'/);
  assert.match(service, /client\.rpc\('schedule_appointment'/);
  assert.match(admin, /ticket\.proposed_appointment_at/);
  assert.doesNotMatch(admin, /rpcAdminSendBookingOffer/);
  assert.doesNotMatch(admin, /confirmDates|confirmLocations/);
});


test('citizens can request a price change and administrators can submit a revised price', () => {
  const migration = read('neon/migrations/20261222030000_citizen_price_change_request.sql').toLowerCase();
  const citizen = read('src/pages/CitizenDashboardPage.tsx');
  const admin = read('src/pages/AdminPortalPage.tsx');
  const types = read('src/types/database.ts');

  assert.match(migration, /price_decision_check[\s\S]*'change requested'/);
  assert.match(migration, /status_check[\s\S]*'price change requested'/);
  assert.match(migration, /p_decision not in \('accepted', 'declined', 'change requested'\)/);
  assert.match(migration, /v_new_status := 'price change requested'/);
  assert.match(migration, /t\.price_decision in \('pending', 'change requested'\)/);
  assert.match(migration, /v_old_status not in \('received by organization', 'price change requested'\)/);
  assert.match(citizen, /handlePriceDecision\(ticket\.id, 'Change requested'\)/);
  assert.match(admin, /ticket\.status === 'Price change requested'/);
  assert.match(types, /'Change requested'/);
  assert.match(types, /'Price change requested'/);
});


test('backend readiness map lists the provider scheduling RPC and only unresolved product gaps', () => {
  const backendMap = read('src/lib/backendMap.ts');
  assert.match(backendMap, /name: 'schedule_appointment'/);
  assert.match(backendMap, /p_proposed_appointment_at/);
  assert.match(backendMap, /id: 'post-confirmation-rescheduling'/);
  assert.match(backendMap, /id: 'external-notification-delivery'/);
  assert.doesNotMatch(backendMap, /id: 'provider-applications'/);
  assert.doesNotMatch(backendMap, /id: 'admin-role-resolution'/);
  assert.doesNotMatch(backendMap, /id: 'appointment-tickets-read'/);
  assert.doesNotMatch(backendMap, /id: 'provider-invitations'/);
  assert.doesNotMatch(backendMap, /id: 'citizen-consent-withdrawal-rpc'/);
});
