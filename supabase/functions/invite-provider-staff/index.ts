import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return respond(405, { error: "Method not allowed." });
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return respond(401, { error: "Sign in is required." });

  let body: { organizationId?: unknown; email?: unknown; memberRole?: unknown };
  try { body = await request.json(); } catch { return respond(400, { error: "A valid JSON request is required." }); }
  const organizationId = typeof body.organizationId === "string" ? body.organizationId : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const memberRole = body.memberRole === "doctor" ? "doctor" : body.memberRole === "staff" ? "staff" : "";
  if (!organizationId || !memberRole || !email) return respond(400, { error: "Organisation, valid email and staff role are required." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const redirectTo = Deno.env.get("PROVIDER_STAFF_INVITE_REDIRECT_URL");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return respond(503, { error: "Provider invitation service is not configured." });

  const caller = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const token = authorization.slice("Bearer ".length);
  const { data: userData, error: userError } = await caller.auth.getUser(token);
  if (userError || !userData.user) return respond(401, { error: "Your sign-in session could not be verified." });

  // This SECURITY DEFINER RPC validates active organisation_admin membership
  // before creating the private invitation record.
  const { data: invitation, error: invitationError } = await caller.rpc("create_provider_staff_invitation", {
    p_organization_id: organizationId,
    p_email: email,
    p_member_role: memberRole,
  });
  if (invitationError || !invitation?.invitation_id) {
    return respond(403, { error: "The invitation could not be created. Check your organisation administrator access and the invitation details." });
  }

  if (invitation.existing_user === true) {
    return respond(200, { success: true, delivery: "in_app" });
  }
  if (!redirectTo) {
    await caller.rpc("cancel_provider_staff_invitation", { p_invitation_id: invitation.invitation_id });
    return respond(503, { error: "The provider invitation redirect URL is not configured." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo });
  if (inviteError) {
    await caller.rpc("cancel_provider_staff_invitation", { p_invitation_id: invitation.invitation_id });
    return respond(409, { error: "The invitation email could not be sent. The address may already have a Supabase Auth account." });
  }

  return respond(200, { success: true, delivery: "email" });
});
