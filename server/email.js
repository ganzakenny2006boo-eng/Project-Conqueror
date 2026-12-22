import express from 'express';
import nodemailer from 'nodemailer';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REQUIRED_SMTP_VARIABLES = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASSWORD', 'EMAIL_FROM'];
const SEND_LIMIT_PER_HOUR = 10;

function read(env, name) {
  const value = env[name];
  return typeof value === 'string' ? value.trim() : '';
}

export function getMissingSmtpVariables(env = process.env) {
  return REQUIRED_SMTP_VARIABLES.filter((name) => !read(env, name));
}

export function getSmtpConfig(env = process.env) {
  if (getMissingSmtpVariables(env).length > 0) return null;
  const port = Number.parseInt(read(env, 'SMTP_PORT'), 10);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) return null;
  const secureSetting = read(env, 'SMTP_SECURE').toLowerCase();
  return {
    host: read(env, 'SMTP_HOST'),
    port,
    secure: secureSetting ? secureSetting === 'true' : port === 465,
    auth: { user: read(env, 'SMTP_USER'), pass: read(env, 'SMTP_PASSWORD') },
    from: read(env, 'EMAIL_FROM'),
  };
}

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderEmail({ heading, paragraphs, actionLabel, actionUrl }) {
  const text = [heading, '', ...paragraphs, '', actionUrl ? `${actionLabel}: ${actionUrl}` : '', '', 'Project Conqueror']
    .filter((line, index, lines) => line !== '' || lines[index - 1] !== '')
    .join('\n');
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;line-height:1.5;color:#1f2937">
<h1 style="font-size:20px">${escapeHtml(heading)}</h1>
${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n')}
${actionUrl ? `<p><a href="${escapeHtml(actionUrl)}">${escapeHtml(actionLabel)}</a></p>` : ''}
<p style="color:#6b7280;font-size:12px">Project Conqueror</p>
</body></html>`;
  return { text, html };
}

export const emailTemplates = {
  providerStaffInvitation({ appUrl, memberRole }) {
    return {
      subject: 'You have been invited to join a Project Conqueror support provider',
      ...renderEmail({
        heading: 'Support provider invitation',
        paragraphs: [
          `A verified support provider organisation has invited this email address to join as ${memberRole === 'organization_admin' ? 'an organisation administrator' : 'a staff member'}.`,
          'Sign in or create an account through the Support Provider portal using this same email address, then review the invitation. Access is granted only after you accept it.',
        ],
        actionLabel: 'Open the Support Provider portal',
        actionUrl: `${appUrl}/auth/provider`,
      }),
    };
  },
  adminInvitation({ appUrl }) {
    return {
      subject: 'Project Conqueror administrator access',
      ...renderEmail({
        heading: 'Administrator access invitation',
        paragraphs: [
          'An existing Project Conqueror administrator has asked you to set up administrator access.',
          'Open the Administrator portal and use "Forgot password" with this email address to receive a secure password-setup link. Access is granted only to accounts already on the administrator allowlist.',
        ],
        actionLabel: 'Open the Administrator portal',
        actionUrl: `${appUrl}/auth/admin`,
      }),
    };
  },
  appointmentNotification({ appUrl }) {
    return {
      subject: 'Update about your Project Conqueror appointment',
      ...renderEmail({
        heading: 'Appointment update',
        paragraphs: ['There is a new update about one of your appointments. For your privacy, details are only shown after you sign in.'],
        actionLabel: 'Sign in to view the update',
        actionUrl: `${appUrl}/auth/citizen`,
      }),
    };
  },
  referralNotification({ appUrl }) {
    return {
      subject: 'Update about your Project Conqueror referral',
      ...renderEmail({
        heading: 'Referral update',
        paragraphs: ['There is a new update about one of your referrals. For your privacy, details are only shown after you sign in.'],
        actionLabel: 'Sign in to view the update',
        actionUrl: `${appUrl}/auth/citizen`,
      }),
    };
  },
};

export function createMailer(env = process.env, transportFactory = nodemailer.createTransport) {
  const config = getSmtpConfig(env);
  if (!config) return { configured: false, send: async () => { throw new Error('email_not_configured'); } };
  const transport = transportFactory({ host: config.host, port: config.port, secure: config.secure, auth: config.auth });
  return {
    configured: true,
    send: ({ to, subject, text, html }) => transport.sendMail({ from: config.from, to, subject, text, html }),
  };
}

function getAppUrl(env) {
  return read(env, 'APP_PUBLIC_URL').replace(/\/+$/, '');
}

function getAllowedAdminInviteEmails(env) {
  return read(env, 'ADMIN_INVITE_ALLOWED_EMAILS')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function createNeonCallerVerifier(env = process.env) {
  const authUrl = read(env, 'NEON_AUTH_URL') || read(env, 'VITE_NEON_AUTH_URL');
  if (!authUrl) return null;
  const jwksUrl = read(env, 'NEON_AUTH_JWKS_URL') || `${authUrl.replace(/\/+$/, '')}/.well-known/jwks.json`;
  const jwks = createRemoteJWKSet(new URL(jwksUrl));
  return async (token) => {
    const { payload } = await jwtVerify(token, jwks);
    if (typeof payload.sub !== 'string' || !payload.sub) throw new Error('invalid_subject');
    return payload;
  };
}

async function callRpcAsCaller(env, fetchImpl, token, fn, args = {}) {
  const dataApiUrl = (read(env, 'NEON_DATA_API_URL') || read(env, 'VITE_NEON_DATA_API_URL')).replace(/\/+$/, '');
  if (!dataApiUrl) throw new Error('data_api_not_configured');
  const response = await fetchImpl(`${dataApiUrl}/rpc/${fn}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(args),
  });
  if (!response.ok) throw new Error(`rpc_failed_${response.status}`);
  return response.json();
}

/**
 * Express router for transactional email that Neon Auth does not send itself.
 * Every request must carry the caller's Neon Auth JWT. Authorization is
 * decided by database RPCs executed as that caller, so the server never sees
 * data the caller cannot already read.
 */
export function createEmailRouter({
  env = process.env,
  mailer = createMailer(env),
  verifyCaller = createNeonCallerVerifier(env),
  fetchImpl = globalThis.fetch,
} = {}) {
  const router = express.Router();
  const sendCounts = new Map();
  router.use(express.json({ limit: '10kb' }));

  router.get('/status', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ configured: mailer.configured && Boolean(getAppUrl(env)) });
  });

  const authenticate = async (req, res, next) => {
    if (!mailer.configured || !getAppUrl(env)) return res.status(503).json({ error: 'email_not_configured' });
    if (!verifyCaller) return res.status(503).json({ error: 'auth_not_configured' });
    const header = req.get('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) return res.status(401).json({ error: 'unauthorized' });
    try {
      req.caller = { token, claims: await verifyCaller(token) };
    } catch {
      return res.status(401).json({ error: 'unauthorized' });
    }
    const now = Date.now();
    const recent = (sendCounts.get(req.caller.claims.sub) ?? []).filter((time) => now - time < 3_600_000);
    if (recent.length >= SEND_LIMIT_PER_HOUR) return res.status(429).json({ error: 'rate_limited' });
    recent.push(now);
    sendCounts.set(req.caller.claims.sub, recent);
    return next();
  };

  router.post('/provider-staff-invitation', authenticate, async (req, res) => {
    const { organizationId, invitationId } = req.body ?? {};
    if (!UUID_PATTERN.test(String(organizationId)) || !UUID_PATTERN.test(String(invitationId))) {
      return res.status(400).json({ error: 'invalid_request' });
    }
    try {
      // Returns rows only when the caller is an active organisation admin.
      const invitations = await callRpcAsCaller(env, fetchImpl, req.caller.token, 'get_provider_org_staff_invitations', {
        p_organization_id: organizationId,
      });
      const invitation = Array.isArray(invitations) ? invitations.find((row) => row.id === invitationId) : null;
      if (!invitation || !EMAIL_PATTERN.test(String(invitation.email))) return res.status(404).json({ error: 'not_found' });
      await mailer.send({ to: invitation.email, ...emailTemplates.providerStaffInvitation({ appUrl: getAppUrl(env), memberRole: invitation.member_role }) });
      return res.json({ success: true });
    } catch (error) {
      console.error('Provider invitation email failed:', error instanceof Error ? error.message : 'unknown');
      return res.status(502).json({ error: 'send_failed' });
    }
  });

  router.post('/admin-invitation', authenticate, async (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const callerEmail = String(req.caller.claims.email ?? '').trim().toLowerCase();
    if (!EMAIL_PATTERN.test(email)) return res.status(400).json({ error: 'invalid_request' });
    if (!getAllowedAdminInviteEmails(env).includes(email) || email === callerEmail) {
      return res.status(403).json({ error: 'forbidden' });
    }
    try {
      const isAdmin = await callRpcAsCaller(env, fetchImpl, req.caller.token, 'is_active_admin');
      if (isAdmin !== true) return res.status(403).json({ error: 'forbidden' });
      await mailer.send({ to: email, ...emailTemplates.adminInvitation({ appUrl: getAppUrl(env) }) });
      return res.json({ success: true });
    } catch (error) {
      console.error('Administrator invitation email failed:', error instanceof Error ? error.message : 'unknown');
      return res.status(502).json({ error: 'send_failed' });
    }
  });

  return router;
}
