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

  let body: { password?: unknown };
  try { body = await request.json(); } catch { return respond(400, { error: "A valid JSON request is required." }); }
  const password = typeof body.password === "string" ? body.password : "";
  if (password.length < 12 || password.length > 128) {
    return respond(400, { error: "Choose a password between 12 and 128 characters." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return respond(503, { error: "Secure provider password setup is not configured." });
  }

  const token = authorization.slice("Bearer ".length);
  const caller = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await caller.auth.getUser(token);
  if (userError || !userData.user?.id) return respond(401, { error: "Your sign-in session could not be verified." });

  const { data: hasInvitation, error: invitationError } =
    await caller.rpc("has_my_provider_staff_invitations");
  if (invitationError || hasInvitation !== true) {
    return respond(403, { error: "A confirmed pending Support Provider invitation is required." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: currentUser, error: currentUserError } =
    await admin.auth.admin.getUserById(userData.user.id);
  if (currentUserError || !currentUser.user) return respond(503, { error: "Your account could not be checked." });
  if (currentUser.user.app_metadata?.must_set_provider_password !== true) {
    return respond(409, { error: "Initial provider password setup is not required." });
  }

  // The invitation email link proves mailbox control. The password is sent
  // only to Supabase Auth over HTTPS and is never logged or persisted here.
  const { error: updateError } = await admin.auth.admin.updateUserById(userData.user.id, {
    password,
    app_metadata: {
      ...currentUser.user.app_metadata,
      must_set_provider_password: false,
      provider_password_setup_completed_at: new Date().toISOString(),
    },
  });
  if (updateError) return respond(400, { error: "The new password could not be saved. Check the password requirements and try again." });

  return respond(200, { success: true });
});
