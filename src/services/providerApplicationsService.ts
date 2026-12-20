import { getSupabaseClient } from '../lib/supabaseClient';

export interface ProviderApplication {
  id: string; applicant_user_id: string; organization_name: string;
  provider_type: 'institution' | 'independent_professional'; contact_email: string; phone: string;
  website: string | null; address: string; description: string;
  registration_reference: string | null; professional_credential_reference: string | null;
  application_status: 'pending' | 'approved' | 'rejected'; review_notes: string | null;
  reviewed_by: string | null; reviewed_at: string | null; organization_id: string | null;
  publicly_listed_at: string | null; created_at: string; updated_at: string;
}
export interface EvidenceFile { name: string; path: string }
function classify(error: { code?: string; message?: string }): 'permission_denied' | 'unavailable' {
  const message = (error.message ?? '').toLowerCase();
  return error.code === '42501' || message.includes('permission') || message.includes('row-level security')
    ? 'permission_denied' : 'unavailable';
}
export async function getOwnProviderApplication() {
  const client = getSupabaseClient();
  if (!client) return { data: null, error: 'unavailable' as const };
  const { data, error } = await client.from('provider_applications').select('*')
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  return error ? { data: null, error: classify(error) } : { data: data as ProviderApplication | null, error: null };
}
export async function submitProviderApplication(v: {
  organizationName: string; providerType: 'institution' | 'independent_professional';
  contactEmail: string; phone: string; website: string; address: string; description: string;
  registrationReference: string; professionalCredentialReference: string;
}) {
  const client = getSupabaseClient();
  if (!client) return { data: null, error: 'unavailable' as const };
  const { data, error } = await client.rpc('submit_provider_application', {
    p_organization_name: v.organizationName, p_provider_type: v.providerType,
    p_contact_email: v.contactEmail, p_phone: v.phone, p_website: v.website || null,
    p_address: v.address, p_description: v.description,
    p_registration_reference: v.providerType === 'institution' ? v.registrationReference : null,
    p_professional_credential_reference: v.providerType === 'independent_professional' ? v.professionalCredentialReference : null,
  });
  return error ? { data: null, error: classify(error) } : { data: data as string, error: null };
}
export async function uploadProviderEvidence(applicationId: string, userId: string, file: File) {
  const client = getSupabaseClient();
  if (!client) return { error: 'unavailable' as const };
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!['pdf', 'jpg', 'jpeg', 'png'].includes(extension) || file.size > 10 * 1024 * 1024 ||
      !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) return { error: 'unavailable' as const };
  const filename = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = userId + '/' + applicationId + '/' + Date.now() + '-' + filename;
  const { error } = await client.storage.from('provider-application-evidence').upload(path, file, { contentType: file.type, upsert: false });
  return { error: error ? classify(error) : null };
}
export async function getAdminProviderApplications() {
  const client = getSupabaseClient();
  if (!client) return { data: null, error: 'unavailable' as const };
  const { data, error } = await client.from('provider_applications').select('*').order('created_at', { ascending: true });
  return error ? { data: null, error: classify(error) } : { data: (data ?? []) as ProviderApplication[], error: null };
}
export async function getApplicationEvidence(app: ProviderApplication) {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'unavailable' as const };
  const folder = app.applicant_user_id + '/' + app.id;
  const { data, error } = await client.storage.from('provider-application-evidence').list(folder);
  return error ? { data: null, error: classify(error) } : {
    data: (data ?? []).filter(f => f.name && !f.name.startsWith('.')).map(f => ({ name: f.name, path: folder + '/' + f.name })) as EvidenceFile[],
    error: null,
  };
}
export async function openApplicationEvidence(path: string) {
  const client = getSupabaseClient();
  if (!client) return { url: null, error: 'unavailable' as const };
  const { data, error } = await client.storage.from('provider-application-evidence').createSignedUrl(path, 60);
  return error ? { url: null, error: classify(error) } : { url: data.signedUrl, error: null };
}
export async function decideProviderApplication(id: string, decision: 'approved' | 'rejected', notes: string) {
  const client = getSupabaseClient();
  if (!client) return { error: 'unavailable' as const };
  const { error } = await client.rpc('review_provider_application', { p_application_id: id, p_decision: decision, p_review_notes: notes });
  return { error: error ? classify(error) : null };
}
export async function publishProviderApplication(id: string, notes: string) {
  const client = getSupabaseClient();
  if (!client) return { error: 'unavailable' as const };
  const { error } = await client.rpc('publish_verified_provider_application', { p_application_id: id, p_verification_notes: notes });
  return { error: error ? classify(error) : null };
}
