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
const authUrl = String(runtimeEnv?.VITE_NEON_AUTH_URL ?? buildEnv.VITE_NEON_AUTH_URL ?? '').trim();
const dataApiUrl = String(runtimeEnv?.VITE_NEON_DATA_API_URL ?? buildEnv.VITE_NEON_DATA_API_URL ?? '').trim();
const evidenceApiUrl = String(runtimeEnv?.VITE_NEON_EVIDENCE_API_URL ?? buildEnv.VITE_NEON_EVIDENCE_API_URL ?? '').trim().replace(/\/$/, '');
const enableLiveFlag = String(
  runtimeEnv?.VITE_NEON_ENABLE_LIVE ?? buildEnv.VITE_NEON_ENABLE_LIVE ?? ''
).trim().toLowerCase() === 'true';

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
            const result = await evidenceRequest(client, '/storage/upload-url', {
              method: 'POST',
              body: JSON.stringify({
                applicationId,
                filename: file.name,
                contentType: options.contentType || file.type,
                size: file.size,
                kind,
              }),
            });
            const uploadResponse = await fetch(result.uploadUrl, {
              method: 'PUT',
              headers: { 'Content-Type': options.contentType || file.type },
              body: file,
            });
            if (!uploadResponse.ok) throw new Error('The evidence file could not be uploaded.');
            const recorded = await evidenceRequest(client, '/storage/record', {
              method: 'POST',
              body: JSON.stringify({ applicationId, path: result.path, filename: file.name }),
            });
            return { data: { path: recorded.path || result.path }, error: null };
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
        return client.rpc('create_provider_staff_invitation', {
          p_organization_id: body.organizationId,
          p_email: body.email,
          p_member_role: body.memberRole,
        });
      }
      if (name === 'complete-admin-password-setup') {
        const body = options.body ?? {};
        const { data: userData, error: userError } = await client.auth.getUser();
        const email = userData?.user?.email;
        if (userError || !email) return { data: null, error: userError ?? { message: 'Administrator session not found.' } };
        const currentPassword = String(body.currentPassword ?? '');
        if (currentPassword) {
          const { error: reauthError } = await client.auth.signInWithPassword({
            email,
            password: currentPassword,
          });
          if (reauthError) return { data: null, error: reauthError };
        }
        const { error: passwordError } = await client.auth.updateUser({ password: String(body.password ?? '') });
        if (passwordError) return { data: null, error: passwordError };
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

export function getLiveDisabledReason(): string {
  return 'This service is temporarily unavailable. Please try again later.';
}
