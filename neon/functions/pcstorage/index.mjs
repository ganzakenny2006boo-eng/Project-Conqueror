import { createHash, createHmac, randomUUID } from 'node:crypto';

const BUCKET = 'provider-application-evidence';
const ALLOWED_ORIGINS = new Set([
  'http://localhost:3000',
  'https://project-conqueror.ai.studio',
  'https://projectconqueror.vercel.app',
  'https://ais-dev-4a25j3wymheiaq3oxbpgxx-94842126383.europe-west3.run.app',
  'https://ais-pre-4a25j3wymheiaq3oxbpgxx-94842126383.europe-west3.run.app',
]);
const ALLOWED_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);

function sha256(value) { return createHash('sha256').update(value).digest('hex'); }
function hmac(key, value, encoding) { return createHmac('sha256', key).update(value).digest(encoding); }
function encodePath(value) { return String(value).split('/').map(encodeURIComponent).join('/'); }
function safeFilename(value) {
  const name = String(value || 'document').normalize('NFKC').replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^\.+/, '').slice(0, 100);
  return name || 'document';
}
function extFor(type) { return type === 'application/pdf' ? 'pdf' : type === 'image/png' ? 'png' : 'jpg'; }

function signedS3Url(method, key, expires = 300, extra = {}) {
  const endpoint = new URL(process.env.AWS_ENDPOINT_URL_S3);
  const access = process.env.AWS_ACCESS_KEY_ID;
  const secret = process.env.AWS_SECRET_ACCESS_KEY;
  const region = process.env.AWS_REGION || 'eu-central-1';
  if (!access || !secret || !endpoint.host) throw new Error('Private storage is not configured.');
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const uri = `${endpoint.pathname.replace(/\/$/, '')}/${encodeURIComponent(BUCKET)}/${encodePath(key)}`;
  const params = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${access}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
    ...extra,
  };
  const canonicalQuery = Object.keys(params).sort().map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`).join('&');
  const canonicalRequest = `${method}\n${uri}\n${canonicalQuery}\nhost:${endpoint.host}\n\nhost\nUNSIGNED-PAYLOAD`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${sha256(canonicalRequest)}`;
  const kDate = hmac(`AWS4${secret}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = hmac(kSigning, stringToSign, 'hex');
  return `${endpoint.origin}${uri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

function json(request, body, status = 200) {
  const origin = request.headers.get('origin') || '';
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin' });
  if (ALLOWED_ORIGINS.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    headers.set('Access-Control-Max-Age', '600');
  }
  return new Response(JSON.stringify(body), { status, headers });
}
function tokenOf(request) {
  const value = request.headers.get('authorization') || '';
  return /^Bearer\s+\S+$/i.test(value) ? value : null;
}
async function rpc(token, name, args = {}) {
  const response = await fetch(`${process.env.NEON_DATA_API_URL}/rpc/${name}`, {
    method: 'POST',
    headers: { Authorization: token, 'Content-Type': 'application/json', Accept: 'application/json', 'Content-Profile': 'public', 'Accept-Profile': 'public' },
    body: JSON.stringify(args),
  });
  const text = await response.text();
  if (!response.ok) throw Object.assign(new Error(response.status === 401 || response.status === 403 ? 'Your session is not authorised for this action.' : 'The private evidence service could not complete the request.'), { status: response.status });
  return text ? JSON.parse(text) : null;
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') return json(request, { ok: true });
    const token = tokenOf(request);
    if (!token) return json(request, { error: 'Sign in is required.' }, 401);
    const url = new URL(request.url);
    try {
      if (request.method === 'POST' && url.pathname.endsWith('/storage/upload')) {
        const form = await request.formData();
        const applicationId = String(form.get('applicationId') || '');
        const filename = safeFilename(form.get('filename'));
        const contentType = String(form.get('contentType') || '');
        const file = form.get('file');
        if (!applicationId || !file || typeof file.arrayBuffer !== 'function' || !ALLOWED_TYPES.has(contentType) || file.size <= 0 || file.size > 10 * 1024 * 1024) return json(request, { error: 'Choose a PDF, JPEG or PNG file no larger than 10 MiB.' }, 400);
        if (await rpc(token, 'can_upload_provider_application_evidence', { p_application_id: applicationId }) !== true) return json(request, { error: 'You cannot upload evidence for this application.' }, 403);
        const userId = await rpc(token, 'current_user_id');
        if (!userId) return json(request, { error: 'Your session could not be verified.' }, 401);
        const kind = String(form.get('kind') || 'supporting_document').replace(/[^a-z_]/g, '').slice(0, 40) || 'supporting_document';
        const key = `${userId}/${applicationId}/${kind}_${randomUUID()}.${extFor(contentType)}`;
        const uploadUrl = signedS3Url('PUT', key, 300);
        const uploaded = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body: await file.arrayBuffer() });
        if (!uploaded.ok) throw new Error('The evidence file could not be stored securely.');
        const evidenceId = await rpc(token, 'record_provider_application_evidence', { p_application_id: applicationId, p_object_key: key, p_original_filename: filename, p_content_type: contentType, p_file_size_bytes: file.size });
        return json(request, { data: { id: evidenceId, path: key, name: filename, created_at: new Date().toISOString(), size: file.size } });
      }
      if (request.method === 'GET' && url.pathname.endsWith('/storage/list')) {
        const applicationId = url.searchParams.get('applicationId') || '';
        if (!applicationId) return json(request, { error: 'An application is required.' }, 400);
        const rows = await rpc(token, 'list_provider_application_evidence', { p_application_id: applicationId });
        const data = (Array.isArray(rows) ? rows : []).map((item) => ({ id: item.id, name: item.name, path: item.path, created_at: item.created_at, size: Number(item.size || 0), metadata: { size: Number(item.size || 0), mimetype: item.content_type } }));
        return json(request, { data });
      }
      if (request.method === 'GET' && url.pathname.endsWith('/storage/signed-url')) {
        const evidenceId = url.searchParams.get('evidenceId') || '';
        if (!evidenceId) return json(request, { error: 'An evidence file is required.' }, 400);
        const rows = await rpc(token, 'get_provider_application_evidence', { p_evidence_id: evidenceId });
        const item = Array.isArray(rows) ? rows[0] : null;
        if (!item?.object_key) return json(request, { error: 'Evidence file not found.' }, 404);
        const signedUrl = signedS3Url('GET', item.object_key, 60, { 'response-content-disposition': `attachment; filename="${safeFilename(item.original_filename)}"`, 'response-content-type': item.content_type });
        return json(request, { signedUrl });
      }
      return json(request, { error: 'Route not found.' }, 404);
    } catch (error) {
      return json(request, { error: error?.message || 'The request could not be completed.' }, Number(error?.status) || 400);
    }
  },
};
