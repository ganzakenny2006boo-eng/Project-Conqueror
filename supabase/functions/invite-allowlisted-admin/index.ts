import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const allowedAdmins = new Set([
  "ganzakenny2006boo@gmail.com",
  "lobbyq42@gmail.com",
]);

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return respond(405, { error: "Method not allowed." });

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return respond(401, { error: "Sign in is required." });

  let body: { email?: unknown };
  try { body = await request.json(); } catch { return respond(400, { error: "A valid JSON request is required." }); }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!allowedAdmins.has(email)) return respond(403, { error: "Only the two authorised administrator identities can be invited." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const redirectTo = Deno.env.get("ADMIN_INVITE_REDIRECT_URL");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !redirectTo) {
    return respond(503, { error: "Secure administrator invitations are not configured." });
  }

  const caller = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const token = authorization.slice("Bearer ".length);
  const { data: userData, error: userError } = await caller.auth.getUser(token);
  if (userError || !userData.user?.email) return respond(401, { error: "Your sign-in session could not be verified." });
  if (userData.user.email.toLowerCase() === email) return respond(409, { error: "This administrator account is already signed in." });

  const { data: authorised, error: roleError } = await caller.rpc("is_active_admin");
  if (roleError || authorised !== true) return respond(403, { error: "Only an authorised administrator can send this invitation." });

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo });
  if (inviteError) return respond(409, { error: "The invitation could not be sent. The address may already have an Auth account or invitation." });

  return respond(200, { success: true });
});
