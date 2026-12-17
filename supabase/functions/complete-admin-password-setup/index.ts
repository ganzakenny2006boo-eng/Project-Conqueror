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

  let body: { currentPassword?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return respond(400, { error: "A valid JSON request is required." });
  }

  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (currentPassword.length > 128) return respond(400, { error: "The current password is too long." });
  if (password.length < 12 || password.length > 128) {
    return respond(400, { error: "Choose a password between 12 and 128 characters." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return respond(503, { error: "Secure password setup is not configured." });
  }

  const accessToken = authorization.slice("Bearer ".length);
  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await callerClient.auth.getUser(accessToken);
  if (userError || !userData.user?.id || !userData.user.email) {
    return respond(401, { error: "Your sign-in session could not be verified." });
  }

  // The database allowlist RPC is the source of truth for pending setup. No browser metadata,
  // user_metadata or client-provided email/role is trusted here.
  const { data: isAuthorised, error: roleError } = await callerClient.rpc("is_allowlisted_admin_identity");
  if (roleError || isAuthorised !== true) {
    return respond(403, { error: "This account is not authorised for administrator access." });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: currentUser, error: currentUserError } =
    await adminClient.auth.admin.getUserById(userData.user.id);
  if (currentUserError || !currentUser.user) {
    return respond(503, { error: "The administrator account could not be checked." });
  }
  if (currentUser.user.app_metadata?.must_change_password !== true) {
    return respond(409, { error: "Initial password setup is not required for this account." });
  }

  if (currentPassword) {
    const passwordVerifier = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error: currentPasswordError } = await passwordVerifier.auth.signInWithPassword({
      email: userData.user.email,
      password: currentPassword,
    });
    if (currentPasswordError || currentPassword === password) {
      return respond(400, { error: "Verify your current password and choose a different new password." });
    }
  } else if (currentUser.user.app_metadata?.password_setup_from_invite !== true) {
    return respond(400, { error: "Enter your current password, or use the secure invitation link for a new account." });
  }

  // Password and trusted app_metadata are changed together server-side.
  // Never log or return the password.
  const { error: updateError } = await adminClient.auth.admin.updateUserById(
    userData.user.id,
    {
      password,
      app_metadata: {
        ...currentUser.user.app_metadata,
        must_change_password: false,
        password_setup_from_invite: false,
        password_setup_completed_at: new Date().toISOString(),
      },
    },
  );
  if (updateError) return respond(400, { error: "The new password could not be saved. Check the password requirements and try again." });

  return respond(200, { success: true });
});
