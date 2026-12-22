import assert from 'node:assert/strict';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { createEmailRouter, createMailer, emailTemplates, escapeHtml, getMissingSmtpVariables } from '../server/email.js';

const smtpEnv = {
  SMTP_HOST: 'smtp.example.test',
  SMTP_PORT: '587',
  SMTP_USER: 'user',
  SMTP_PASSWORD: 'secret',
  EMAIL_FROM: 'Project Conqueror <no-reply@example.test>',
  APP_PUBLIC_URL: 'https://app.example.test/',
  VITE_NEON_DATA_API_URL: 'https://data.example.test/rest/v1',
  ADMIN_INVITE_ALLOWED_EMAILS: 'other-admin@example.test',
};

const orgId = '11111111-1111-4111-8111-111111111111';
const inviteId = '22222222-2222-4222-8222-222222222222';

async function startServer(options: Parameters<typeof createEmailRouter>[0]) {
  const app = express();
  app.use('/api/email', createEmailRouter(options));
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  return { base: `http://127.0.0.1:${port}/api/email`, close: () => new Promise((r) => server.close(r)) };
}

function fakeMailer() {
  const sent: Array<Record<string, string>> = [];
  const mailer: any = { configured: true, send: async (message: Record<string, string>) => { sent.push(message); } };
  return { sent, mailer };
}

const verifyCaller = async (token: string) => {
  if (token !== 'valid-token') throw new Error('bad');
  return { sub: 'caller-id', email: 'admin@example.test' };
};

test('SMTP configuration is reported missing until every required variable is set, without leaking values', () => {
  assert.deepEqual(getMissingSmtpVariables({}), ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASSWORD', 'EMAIL_FROM']);
  assert.deepEqual(getMissingSmtpVariables(smtpEnv), []);
  assert.equal(createMailer({}).configured, false);
  let transportOptions: any = null;
  const mailer = createMailer(smtpEnv, ((options: any) => { transportOptions = options; return { sendMail: async () => ({}) }; }) as any);
  assert.equal(mailer.configured, true);
  assert.equal(transportOptions.secure, false);
  assert.equal(transportOptions.host, 'smtp.example.test');
});

test('email templates escape HTML and never include private record details', () => {
  assert.equal(escapeHtml('<script>"x"</script>'), '&lt;script&gt;&quot;x&quot;&lt;/script&gt;');
  const appointment = emailTemplates.appointmentNotification({ appUrl: 'https://app.example.test' });
  assert.match(appointment.text, /only shown after you sign in/);
  const invite = emailTemplates.providerStaffInvitation({ appUrl: 'https://app.example.test', memberRole: 'staff' });
  assert.match(invite.text, /https:\/\/app\.example\.test\/auth\/provider/);
});

test('email endpoints fail closed when SMTP is not configured', async () => {
  const server = await startServer({ env: {}, mailer: createMailer({}), verifyCaller });
  try {
    const status = await fetch(`${server.base}/status`).then((r) => r.json());
    assert.deepEqual(status, { configured: false });
    const res = await fetch(`${server.base}/admin-invitation`, { method: 'POST', headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json' }, body: '{"email":"other-admin@example.test"}' });
    assert.equal(res.status, 503);
  } finally { await server.close(); }
});

test('email endpoints reject missing or invalid Neon tokens', async () => {
  const { mailer, sent } = fakeMailer();
  const server = await startServer({ env: smtpEnv, mailer, verifyCaller });
  try {
    for (const headers of [{}, { Authorization: 'Bearer forged' }] as Record<string, string>[]) {
      const res = await fetch(`${server.base}/admin-invitation`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{"email":"other-admin@example.test"}' });
      assert.equal(res.status, 401);
    }
    assert.equal(sent.length, 0);
  } finally { await server.close(); }
});

test('administrator invitations require an active admin and an allowlisted recipient', async () => {
  const { mailer, sent } = fakeMailer();
  let isAdmin = false;
  const calls: string[] = [];
  const fetchImpl = (async (url: string, init: any) => {
    calls.push(`${url} ${init.headers.Authorization}`);
    return new Response(JSON.stringify(isAdmin), { status: 200 });
  }) as typeof fetch;
  const server = await startServer({ env: smtpEnv, mailer, verifyCaller, fetchImpl });
  const post = (email: string) => fetch(`${server.base}/admin-invitation`, { method: 'POST', headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
  try {
    assert.equal((await post('stranger@example.test')).status, 403);
    assert.equal((await post('other-admin@example.test')).status, 403);
    isAdmin = true;
    assert.equal((await post('other-admin@example.test')).status, 200);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, 'other-admin@example.test');
    assert.ok(calls.every((call) => call.endsWith('Bearer valid-token') && call.includes('/rpc/is_active_admin')));
  } finally { await server.close(); }
});

test('provider staff invitation emails are sent only for invitations visible to the caller', async () => {
  const { mailer, sent } = fakeMailer();
  const fetchImpl = (async () => new Response(JSON.stringify([{ id: inviteId, email: 'staff@example.test', member_role: 'staff' }]), { status: 200 })) as typeof fetch;
  const server = await startServer({ env: smtpEnv, mailer, verifyCaller, fetchImpl });
  const post = (body: unknown) => fetch(`${server.base}/provider-staff-invitation`, { method: 'POST', headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  try {
    assert.equal((await post({ organizationId: 'not-a-uuid', invitationId: inviteId })).status, 400);
    assert.equal((await post({ organizationId: orgId, invitationId: '33333333-3333-4333-8333-333333333333' })).status, 404);
    assert.equal((await post({ organizationId: orgId, invitationId: inviteId })).status, 200);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, 'staff@example.test');
  } finally { await server.close(); }
});
