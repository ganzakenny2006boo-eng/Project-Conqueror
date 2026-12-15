# Backend Readiness & Required Work — Project Conqueror

This document lists the honest implementation status of every frontend feature against the **actual existing Supabase permissions, RLS policies, table grants, and RPC functions**. In accordance with preservation rules, **no SQL, migrations, or schema changes were executed by the frontend, and `VITE_SUPABASE_ENABLE_LIVE` remains `"false"`.**

See also `src/lib/backendMap.ts` (`KNOWN_BACKEND_GAPS`).

---

## 1. Fully Implemented & Supported Once Live Mode Is Enabled

- **Public Pages & Directories:** `/`, `/providers` (`organizations` where `verified = true`), `/services` (`services` where `active = true` + `organizations.verified = true`), `/privacy`, `/terms`, `/accessibility`.
- **Supported Auth Flows:** Email/password login (`signInWithPassword`), Password Recovery (`resetPasswordForEmail` -> `verifyOtp` -> `updateUser` -> `signOut`), Google OAuth sign-in & unassigned Citizen profile creation (`signInWithOAuth` + role-conflict guard + `citizens` insert; requires Google OAuth provider/redirect setup in Supabase Auth).
- **Citizen Core Read/Create Flows (`/dashboard`, `/dashboard/citizen`):** Citizen profile read/update (`citizens`), support request submission (`requests` with `status: 'Pending'`) & list, request timeline (`request_status_history`), consent record viewing (`consent_records` `SELECT`), private notification viewing (`notifications`, `account_notifications`), and verified provider/service browsing.
- **Provider Identity & Read Views (`/portal/provider`):** Active provider membership check (`organization_members`), organisation profile view (`organizations`), services list (`services`), and account notifications (`account_notifications`).

---

## 2. Frontend Screens That Exist But Cannot Perform Their Actions Against the Current Backend

| Screen / Control | Wired Code in Frontend | Why It Cannot Execute Today |
|---|---|---|
| **Administrator Portal (`/admin`)** | `AdminPortalPage.tsx`, `RouteGuard.tsx`, `AuthContext.tsx` | `admin_members` lacks authenticated `SELECT` grants/RLS and `is_active_admin()` returns boolean only; `resolveOwnAdminRole()` fails closed (`adminRole = null`), blocking all admin roles from entering `/admin`. |
| **Admin Appointment Actions (`send_appointment_to_organization`, `propose_appointment_price`, `confirm_appointment`)** | `AdminPortalPage.tsx`, `supabaseService.ts` | Blocked twice: `/admin` cannot open (`admin_members`), and `fetchAdminAppointmentTickets()` cannot read `appointment_tickets` (no direct authenticated `SELECT` permissions). |
| **Citizen Appointment List, Price Decision (`decide_appointment_price`) & Appointment Timeline** | `CitizenDashboardPage.tsx`, `supabaseService.ts` | `fetchCitizenAppointments()` queries `appointment_tickets`, which lacks direct authenticated `SELECT` permissions; tickets remain `[]`, hiding price-approval buttons and leaving `fetchAppointmentHistory([])` empty. |
| **Provider Referral / Appointment List & `respond_to_appointment()`** | `ProviderPortalPage.tsx`, `supabaseService.ts` | `fetchProviderAppointments()` queries `appointment_tickets`, which lacks direct authenticated `SELECT` permissions; `organization_admin` response controls never receive tickets. |
| **Citizen Consent Withdrawal (`withdrawCitizenConsent`)** | `CitizenDashboardPage.tsx`, `supabaseService.ts` | Calls `.from('consent_records').update(...)`, which lacks confirmed citizen `UPDATE` RLS or a `withdraw_consent(p_consent_id)` RPC; reports unavailable notice on failure. |
| **Provider Staff Directory (`fetchProviderStaffMembers`)** | `ProviderPortalPage.tsx`, `supabaseService.ts` | Works for reading own row; listing fellow organisation members for `organization_admin` requires org-scoped `SELECT` RLS on `organization_members`. |
| **Audit Log Viewer (`fetchAdminAuditLogs`)** | `AdminPortalPage.tsx`, `supabaseService.ts` | Unreachable while `/admin` is blocked; also requires confirmed `SELECT` RLS on `audit_logs` for `super_admin` and `auditor`. |

---

## 3. Features Requiring Additional Backend Work

| Feature / Area | Current Limitation in Existing Backend | Required Backend Work | Frontend Behaviour Today |
|---|---|---|---|
| **Admin Role Verification** (`/admin`) | `is_active_admin()` returns boolean only; `admin_members` lacks authenticated `SELECT` grants/RLS policies. | Add a `SECURITY DEFINER` RPC (e.g., `get_my_admin_role()`) or authenticated self-read `SELECT` RLS policy on `admin_members`. | `RouteGuard` **fails closed** when exact `admin_role` cannot be verified, blocking `/admin`. |
| **Appointment Ticket Reading** (`/dashboard`, `/portal/provider`, `/admin`) | `appointment_tickets` lacks direct authenticated `SELECT` permissions. | Add scoped `SELECT` RLS policies + `GRANT SELECT` or dedicated `SECURITY DEFINER` read RPCs for owning citizens, consented `organization_admin` members, and active admins. | Renders honest empty/unavailable states cleanly without faking records. |
| **OTP-First Citizen Registration** (`/auth`) | Client-side `signInWithOtp` cannot verify email uniqueness across existing Citizens, Providers, and Admins safely. | Deploy an Edge Function or Auth Hook checking `auth.users`, `citizens`, `organization_members`, and `admin_members` prior to issuing signup OTPs, plus DB triggers blocking privileged accounts from `citizens`. | Unsafe `signInWithOtp` path is blocked; password sign-in, Google login, and password recovery remain active. |
| **Provider Onboarding Applications** (`/apply/provider`) | No `provider_applications` table or review workflow exists in the 13-table schema. | Create `provider_applications` table (or Edge Function) with RLS + admin review workflow converting approved records into `organizations` and `organization_members`, plus provider verification toggles in `/admin`. | Displays eligibility guidance and read-only preview with submission disabled; never fakes a saved application. |
| **Consent Creation & Withdrawal** (`/dashboard`) | No citizen consent-grant workflow or confirmed `consent_records` `UPDATE` RLS / `withdraw_consent` RPC exists. | Add scoped consent creation flow and citizen `UPDATE` RLS on `consent_records` (for `withdrawn_at` / `consent_given`) or a `withdraw_consent(p_consent_id)` RPC. | Displays read-only consent records; reports polite unavailable notice if withdrawal fails. |
| **Provider Staff Invitations & Service/Profile Edits** (`/portal/provider`) | No `organization_invitations` table or acceptance RPC exists; service/profile update policies unverified. | Add `organization_invitations` table + invitation/acceptance RPCs restricted to active `organization_admin`, plus scoped service/profile management policies. | Displays read-only profile/services, staff list (for `organization_admin`), and polite notice that online invitations are unavailable. |
| **Individual Doctor/Staff Ticket Assignment** (`/portal/provider`) | `organization_can_access_ticket` authorizes `organization_admin` only; `appointment_tickets` has no `assigned_member_id` column. | Add `assigned_member_id` (or assignment table) and RLS policies differentiating `organization_admin`, `doctor`, and `staff`. | Restricts `respond_to_appointment()` strictly to `organization_admin`; keeps `doctor`/`staff` views read-only. |
| **Draft Ticket Creation & Admin Verification Controls** (`/admin`) | No admin RPC/policy confirmed for creating `appointment_tickets` (`Draft`), toggling `organizations.verified`, managing `services`, or managing `admin_members`. | Add authorised `SECURITY DEFINER` RPCs or admin RLS policies for draft ticket creation, provider verification, and service oversight. | Admin portal stays strictly within existing read + 3 existing appointment RPCs. |
| **Audit Log Inspection & Mutation Logging** (`/admin`) | Direct read/write grants on `audit_logs` depend on strict admin RLS policies and server-side triggers. | Verify `SELECT` RLS on `audit_logs` for `super_admin`/`auditor` and add triggers for all sensitive mutations. | Displays audit logs when permitted; shows polite access notice if denied. |
| **Notification Read-State Mutation** (`/dashboard`, `/portal/provider`) | Mark-as-read `UPDATE` policies on `notifications` / `account_notifications` are not confirmed. | Confirm/add owner `UPDATE` policy (scoped to `read_at`) or mark-read RPC. | Displays `Read` / `Unread` status (`read_at`) accurately without fake client-only toggles. |

---

## 4. Minimum Checklist Before Safely Enabling `VITE_SUPABASE_ENABLE_LIVE="true"`

1. **Resolve `admin_members` role lookup** (`get_my_admin_role()` RPC or authenticated self-read `SELECT` RLS) and update `resolveOwnAdminRole()` if using a new RPC.
2. **Enable scoped `appointment_tickets` read access** (authenticated `SELECT` RLS + grants or scoped read RPCs) for owning citizens, consented `organization_admin` accounts, and active admins.
3. **Confirm Supabase Auth configuration:** Google OAuth provider enabled + `/auth/citizen` redirect URL allow-listed; email password recovery templates configured; server-side pre-OTP guard deployed if enabling OTP registration.
4. **Verify existing RLS policies** on `citizens` (`UPDATE`), `consent_records` (`UPDATE` or `withdraw_consent` RPC), `organization_members` (`organization_admin` `SELECT`), `audit_logs` (`super_admin`/`auditor` `SELECT`), and `organizations`/`services` (provider & admin `SELECT`).
5. **Supply `.env` credentials** (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` only — never `service_role`) and test each role end-to-end before public launch.
