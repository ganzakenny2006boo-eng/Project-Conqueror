import { createClient } from '@neon/neon-js/supabase';

type RuntimeNeonConfig = {
  VITE_NEON_AUTH_URL?: string;
  VITE_NEON_DATA_API_URL?: string;
  VITE_NEON_EVIDENCE_API_URL?: string;
  VITE_NEON_ENABLE_LIVE?: string | boolean;
};

export type BackendUser = {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
  [key: string]: unknown;
};

export type BackendSession = {
  user: BackendUser;
  access_token: string;
  refresh_token?: string;
  expires_at?: number;
  token_type?: string;
  [key: string]: unknown;
};

declare global {
  interface Window {
    __PROJECT_CONQUEROR_CONFIG__?: RuntimeNeonConfig;
  }
}

const buildEnv = import.meta.env ?? {};
const runtimeEnv = typeof window !== 'undefined' ? window.__PROJECT_CONQUEROR_CONFIG__ : undefined;

// Public Neon endpoints for the existing Project Conqueror production branch.
// These are public endpoints, not credentials. Safe defaults keep the
// frontend connected when an optional runtime-config.js route is unavailable.
// Explicit environment values still take precedence.
const DEFAULT_NEON_AUTH_URL = 'https://ep-wild-smoke-bg4f97l5.neonauth.c-9.eu-central-1.aws.neon.tech/project_conqueror/auth';
const DEFAULT_NEON_DATA_API_URL = 'https://ep-wild-smoke-bg4f97l5.apirest.c-9.eu-central-1.aws.neon.tech/project_conqueror/rest/v1';

const authUrl = String(
  runtimeEnv?.VITE_NEON_AUTH_URL || buildEnv.VITE_NEON_AUTH_URL || DEFAULT_NEON_AUTH_URL,
).trim();
const dataApiUrl = String(
  runtimeEnv?.VITE_NEON_DATA_API_URL || buildEnv.VITE_NEON_DATA_API_URL || DEFAULT_NEON_DATA_API_URL,
).trim();
const evidenceApiUrl = String(runtimeEnv?.VITE_NEON_EVIDENCE_API_URL ?? buildEnv.VITE_NEON_EVIDENCE_API_URL ?? '').trim().replace(/\/$/, '');
const configuredLiveFlag = runtimeEnv?.VITE_NEON_ENABLE_LIVE ?? buildEnv.VITE_NEON_ENABLE_LIVE;
const enableLiveFlag = configuredLiveFlag === undefined || configuredLiveFlag === null || String(configuredLiveFlag).trim() === ''
  ? true
  : String(configuredLiveFlag).trim().toLowerCase() === 'true';

export const NEON_CONFIG = {
  hasCredentials: Boolean(authUrl && dataApiUrl),
  liveFlagRequested: enableLiveFlag,
  isLiveEnabled: enableLiveFlag && Boolean(authUrl && dataApiUrl),
  hasEvidenceApi: Boolean(evidenceApiUrl),
} as const;

type ApiResult<T> = { data: T | null; error: { message: string; code?: string } | null };

let cachedClient: any = null;

async function getAccessToken(client: any): Promise<string> {
  const { data, error } = await client.auth.getSession();
  const token = data?.session?.access_token;
  if (error || !token) throw new Error('Sign in to continue.');
  return token;
}

async function evidenceRequest(client: any, path: string, init: RequestInit = {}): Promise<any> {
  if (!evidenceApiUrl) throw new Error('The private evidence service is not configured.');
  const token = await getAccessToken(client);
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${evidenceApiUrl}${path}`, { ...init, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error || 'The private evidence service is unavailable.');
  return payload;
}

async function sendTransactionalEmail(client: any, action: string, body: Record<string, unknown>): Promise<boolean> {
  try {
    const token = await getAccessToken(client);
    const response = await fetch(`/api/email/${action}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return response.ok;
  } catch {
    return false;
  }
}

function attachCompatibilityServices(client: any): any {
  client.storage = {
    from(bucket: string) {
      if (bucket !== 'provider-application-evidence') {
        return {
          upload: async () => ({ data: null, error: { message: 'Unsupported private storage bucket.' } }),
          list: async () => ({ data: null, error: { message: 'Unsupported private storage bucket.' } }),
          createSignedUrl: async () => ({ data: null, error: { message: 'Unsupported private storage bucket.' } }),
        };
      }
      return {
        upload: async (path: string, file: File, options: { contentType?: string } = {}) => {
          try {
            const segments = path.split('/');
            const applicationId = segments[1] ?? '';
            const fileToken = segments[2] ?? '';
            const kind = fileToken.split('_').slice(0, -1).join('_') || 'supporting_document';
            const form = new FormData();
            form.append('applicationId', applicationId);
            form.append('filename', file.name);
            form.append('contentType', options.contentType || file.type);
            form.append('kind', kind);
            form.append('file', file, file.name);
            const result = await evidenceRequest(client, '/storage/upload', {
              method: 'POST',
              body: form,
            });
            return { data: { path: result.data?.path || path }, error: null };
          } catch (error) {
            return { data: null, error: { message: error instanceof Error ? error.message : 'Evidence upload failed.' } };
          }
        },
        list: async (prefix: string, _options?: unknown) => {
          try {
            const applicationId = prefix.split('/')[1] ?? '';
            const result = await evidenceRequest(client, `/storage/list?applicationId=${encodeURIComponent(applicationId)}`);
            return { data: result.data ?? [], error: null };
          } catch (error) {
            return { data: null, error: { message: error instanceof Error ? error.message : 'Evidence listing failed.' } };
          }
        },
        createSignedUrl: async (path: string, _expiresIn = 60, _options?: unknown) => {
          try {
            const applicationId = path.split('/')[1] ?? '';
            const listing = await evidenceRequest(client, `/storage/list?applicationId=${encodeURIComponent(applicationId)}`);
            const file = (listing.data ?? []).find((item: { path?: string }) => item.path === path);
            if (!file?.id) throw new Error('Evidence file not found.');
            const result = await evidenceRequest(client, `/storage/signed-url?evidenceId=${encodeURIComponent(file.id)}`);
            return { data: { signedUrl: result.signedUrl }, error: null };
          } catch (error) {
            return { data: null, error: { message: error instanceof Error ? error.message : 'Evidence link could not be created.' } };
          }
        },
      };
    },
  };

  client.functions = {
    invoke: async (name: string, options: { body?: Record<string, unknown> } = {}) => {
      if (name === 'invite-provider-staff') {
        const body = options.body ?? {};
        const { data, error } = await client.rpc('create_provider_staff_invitation', {
          p_organization_id: body.organizationId,
          p_email: body.email,
          p_member_role: body.memberRole,
        });
        if (error) return { data, error };
        const invitationId = typeof data === 'string' ? data : data?.id ?? data?.invitation_id;
        const emailSent = invitationId
          ? await sendTransactionalEmail(client, 'provider-staff-invitation', { organizationId: body.organizationId, invitationId })
          : false;
        return { data: { ...(typeof data === 'object' && data ? data : { id: data }), emailSent }, error: null };
      }
      if (name === 'invite-allowlisted-admin') {
        const body = options.body ?? {};
        const emailSent = await sendTransactionalEmail(client, 'admin-invitation', { email: body.email });
        return emailSent
          ? { data: { success: true, emailSent }, error: null }
          : { data: null, error: { message: 'The administrator invitation email could not be sent. Check that SMTP email delivery is configured.' } };
      }
      if (name === 'complete-admin-password-setup') {
        const body = options.body ?? {};
        const { data: userData, error: userError } = await client.auth.getUser();
        const email = userData?.user?.email;
        if (userError || !email) return { data: null, error: userError ?? { message: 'Administrator session not found.' } };
        const currentPassword = String(body.currentPassword ?? '');
        const newPassword = String(body.password ?? '');
        // Neon Auth does not support updateUser({ password }). With a current
        // password we use Better Auth's changePassword. Without one, the
        // database RPC only succeeds when the credential was already changed
        // after setup started (for example through an emailed reset link).
        if (currentPassword) {
          const betterAuth = getNeonAuthInstance(client);
          if (!betterAuth?.changePassword) {
            return { data: null, error: { message: 'Password change is not available.' } };
          }
          const { error: changeError } = await betterAuth.changePassword({
            currentPassword,
            newPassword,
            revokeOtherSessions: true,
          });
          if (changeError) return { data: null, error: changeError };
        }
        const { data, error } = await client.rpc('complete_admin_password_setup');
        return { data: { success: data === true }, error };
      }
      return { data: null, error: { message: `Unsupported backend action: ${name}` } };
    },
  };
  return client;
}

export function getBackendClient(): any | null {
  if (!NEON_CONFIG.isLiveEnabled) return null;
  if (!cachedClient) {
    const client = createClient({
      auth: {
        url: authUrl,
        allowAnonymous: true,
      },
      dataApi: {
        url: dataApiUrl,
      },
    }) as any;
    cachedClient = attachCompatibilityServices(client);
  }
  return cachedClient;
}

export function getNeonAuthInstance(client: any): any | null {
  try {
    return client?.auth?.getBetterAuthInstance?.() ?? null;
  } catch {
    return null;
  }
}

/**
 * Completes a Neon Auth (Better Auth) password reset using the single-use
 * token delivered as `?token=` on the clickable reset link.
 */
export async function completePasswordReset(token: string, newPassword: string): Promise<ApiResult<true>> {
  const client = getBackendClient();
  const betterAuth = getNeonAuthInstance(client);
  if (!betterAuth?.resetPassword) {
    return { data: null, error: { message: getLiveDisabledReason() } };
  }
  const { error } = await betterAuth.resetPassword({ token, newPassword });
  if (error) {
    return { data: null, error: { message: error.message ?? 'Password reset failed.', code: error.code } };
  }
  return { data: true, error: null };
}

/**
 * Requests a clickable password-reset email directly from Managed Neon Auth.
 * The current Supabase-compatible adapter's resetPasswordForEmail method is
 * marked TODO upstream and does not reliably send reset emails. Use the
 * documented Better Auth HTTP endpoint instead.
 */
export async function requestNeonPasswordReset(email: string, redirectTo: string): Promise<ApiResult<true>> {
  if (!NEON_CONFIG.isLiveEnabled) {
    return { data: null, error: { message: getLiveDisabledReason() } };
  }
  try {
    const neonAuthBaseUrl = authUrl.endsWith('/') ? authUrl.slice(0, -1) : authUrl;
    const response = await fetch(`${neonAuthBaseUrl}/request-password-reset`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: email.trim(), redirectTo }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload?.status === false || payload?.success === false) {
      return {
        data: null,
        error: { message: payload?.message || payload?.error || 'The password-reset email could not be requested.', code: payload?.code },
      };
    }
    return { data: true, error: null };
  } catch (error) {
    return {
      data: null,
      error: { message: error instanceof Error ? error.message : 'The password-reset service could not be reached.' },
    };
  }
}

export function getLiveDisabledReason(): string {
  return 'This service is temporarily unavailable. Please try again later.';
}
