import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { KNOWN_PUBLIC_RPCS } from '../src/lib/backendMap';
import { getLiveDisabledReason, getBackendClient, NEON_CONFIG } from '../src/lib/backendClient';
import {
  checkIsActiveAdmin,
  createCitizenRequest,
  fetchActivePublicServices,
  fetchVerifiedProviders,
  rpcConfirmAppointment,
  rpcDecideAppointmentPrice,
  rpcProposeAppointmentPrice,
  rpcRespondToAppointment,
  rpcSendAppointmentToOrganization,
} from '../src/services/supabaseService';
import { APPOINTMENT_STATUS_ORDER } from '../src/types/database';

const ROOT = process.cwd();

test('live mode defaults to disabled and never stores service_role credentials', () => {
  assert.equal(NEON_CONFIG.isLiveEnabled, false);
  assert.equal(getBackendClient(), null);
  assert.equal(getLiveDisabledReason(), 'This service is temporarily unavailable. Please try again later.');

  const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');
  assert.match(envExample, /VITE_NEON_ENABLE_LIVE="false"/);
  assert.doesNotMatch(envExample, /service_role/i);

  const serviceSrc = fs.readFileSync(path.join(ROOT, 'src/services/supabaseService.ts'), 'utf8');
  assert.doesNotMatch(serviceSrc, /service_role/i);
});

test('public directory reads return empty verified arrays safely while live mode is paused', async () => {
  const providersRes = await fetchVerifiedProviders();
  assert.equal(providersRes.error, null);
  assert.deepEqual(providersRes.data, []);
  assert.equal(providersRes.liveDisabled, true);

  const servicesRes = await fetchActivePublicServices();
  assert.equal(servicesRes.error, null);
  assert.deepEqual(servicesRes.data, []);
  assert.equal(servicesRes.liveDisabled, true);
});

test('authenticated mutations/RPCs fail safely with live_disabled and never fake success', async () => {
  const reqRes = await createCitizenRequest({
    citizen_id: '00000000-0000-0000-0000-000000000001',
    service_id: null,
    reference_number: 'PC-2026-TEST01',
    description: 'Test request',
  });
  assert.equal(reqRes.data, null);
  assert.equal(reqRes.error, 'live_disabled');

  const checks = await Promise.all([
    checkIsActiveAdmin(),
    rpcSendAppointmentToOrganization('ticket-1'),
    rpcRespondToAppointment('ticket-1', 'Approved', 'note'),
    rpcProposeAppointmentPrice('ticket-1', 5000, 'RWF'),
    rpcDecideAppointmentPrice('ticket-1', 'Accepted'),
    rpcConfirmAppointment('ticket-1', new Date().toISOString(), 'Kigali'),
  ]);

  for (const res of checks) {
    assert.equal(res.data, null);
    assert.equal(res.error, 'live_disabled');
  }
});

test('public RPC names and parameter signatures match the Project Conqueror contract', () => {
  const byName = new Map(KNOWN_PUBLIC_RPCS.map((rpc) => [rpc.name, rpc.params]));
  assert.deepEqual(byName.get('send_appointment_to_organization'), ['p_ticket_id']);
  assert.deepEqual(byName.get('respond_to_appointment'), ['p_ticket_id', 'p_response', 'p_notes']);
  assert.deepEqual(byName.get('propose_appointment_price'), ['p_ticket_id', 'p_price', 'p_currency']);
  assert.deepEqual(byName.get('decide_appointment_price'), ['p_ticket_id', 'p_decision']);
  assert.deepEqual(byName.get('confirm_appointment'), ['p_ticket_id', 'p_confirmed_at', 'p_location']);
  assert.deepEqual(byName.get('is_active_admin'), []);
  assert.deepEqual(byName.get('get_provider_org_staff'), ['p_organization_id']);

  const serviceSrc = fs.readFileSync(path.join(ROOT, 'src/services/supabaseService.ts'), 'utf8');
  assert.match(serviceSrc, /\.rpc\('send_appointment_to_organization',\s*\{\s*p_ticket_id:/);
  assert.match(serviceSrc, /\.rpc\('respond_to_appointment',\s*\{\s*p_ticket_id:/);
  assert.match(serviceSrc, /\.rpc\('propose_appointment_price',\s*\{\s*p_ticket_id:/);
  assert.match(serviceSrc, /\.rpc\('decide_appointment_price',\s*\{\s*p_ticket_id:/);
  assert.match(serviceSrc, /\.rpc\('confirm_appointment',\s*\{\s*p_ticket_id:/);
  assert.match(serviceSrc, /\.rpc\('is_active_admin'\)/);
});

test('verified public discovery excludes internal test fixtures', () => {
  const serviceSrc = fs.readFileSync(path.join(ROOT, 'src/services/supabaseService.ts'), 'utf8');
  assert.match(serviceSrc, /\.eq\('verified', true\)[\s\S]*?\.eq\('is_test_fixture', false\)/);
  assert.match(serviceSrc, /\.eq\('organizations\.verified', true\)[\s\S]*?\.eq\('organizations\.is_test_fixture', false\)/);
});

test('citizens can submit a general support request when no public services are listed', () => {
  const citizenSrc = fs.readFileSync(path.join(ROOT, 'src/pages/CitizenDashboardPage.tsx'), 'utf8');
  assert.match(citizenSrc, /service_id: selectedServiceId \|\| null/);
  assert.match(citizenSrc, /General support request/);
  assert.match(citizenSrc, /services\.length === 0/);
  assert.doesNotMatch(citizenSrc, /Please select a service first/);
});

test('administrator request inbox can create a consent-gated provider referral', () => {
  const adminSrc = fs.readFileSync(path.join(ROOT, 'src/pages/AdminPortalPage.tsx'), 'utf8');
  assert.match(adminSrc, /rpcCreateAppointmentTicket\(requestId, organizationId\)/);
  assert.match(adminSrc, /citizen must give consent before the provider receives the request/i);
  assert.match(adminSrc, /eligibleProviders = req\.service_id/);
});

test('database schema usage respects exact column names and appointment status enums', () => {
  assert.deepEqual(APPOINTMENT_STATUS_ORDER, [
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
  ]);

  const serviceSrc = fs.readFileSync(path.join(ROOT, 'src/services/supabaseService.ts'), 'utf8');
  // requests default status is Pending
  assert.match(serviceSrc, /status:\s*'Pending'/);
  // Provider memberships are self-read only; cross-member staff lists use a scoped RPC.
  assert.match(serviceSrc, /\.from\('organization_members'\)\s*\n\s*\.select\('id, organization_id, user_id, member_role, active, created_at'\)\s*\n\s*\.eq\('user_id'/);
  assert.match(serviceSrc, /\.rpc\('get_provider_org_staff',\s*\{\s*p_organization_id:/);
  // citizens query never selects invented email/phone columns
  assert.match(serviceSrc, /\.from\('citizens'\)\s*\n\s*\.select\('id, full_name, preferred_language, district, created_at'\)/);
});
