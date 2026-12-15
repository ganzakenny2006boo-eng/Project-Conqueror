# Roles and Permissions — Project Conqueror

Access control is enforced fail-closed in `AuthContext.tsx` and `RouteGuard.tsx`, while final security enforcement remains the responsibility of Supabase Row Level Security (RLS) and `SECURITY DEFINER` RPCs.

---

## 1. Account Types & Portal Routing

| Role / Kind | Verification Source | Authorised Portal |
|---|---|---|
| Anonymous visitor | No active session | Public pages only (`/`, `/providers`, `/services`, `/apply/provider`, `/auth/*`, `/privacy`, `/terms`, `/accessibility`) |
| Citizen | `citizens.id = auth.uid()` | `/dashboard` & `/dashboard/citizen` |
| Support Provider | `organization_members` (`active = true`) | `/portal/provider` |
| Administrator | `is_active_admin() === true` **AND** verified `admin_members.admin_role` | `/admin` |

---

## 2. Support Provider Internal Roles (`organization_members.member_role`)

All Support Providers (hospitals, clinics, NGOs, independent psychologists, psychiatrists, and counsellors) share **one unified portal** (`/portal/provider`). Internal capabilities are scoped strictly to `member_role`:

- **`organization_admin`:**
  - Can respond to consented referral/appointment tickets via `respond_to_appointment()` *(UI action is wired, but requires `appointment_tickets` `SELECT` permissions/read RPC to load tickets at runtime)*.
  - Can query `organization_members` staff list for their organisation *(visibility of other team members depends on org-scoped `SELECT` RLS; online staff invitations are unavailable)*.
  - Organisation profile and services views are currently read-only (`ProviderPortalPage.tsx` has no service/profile edit forms).
- **`doctor` and `staff`:**
  - Restricted to read-only views of their organisation profile, services, and account notifications.
  - **Cannot** invoke `respond_to_appointment()` (backend `organization_can_access_ticket` authorizes active `organization_admin` with valid citizen consent only).
  - **Cannot** manage organisation staff or call `propose_appointment_price()` / `confirm_appointment()`.

---

## 3. Administrator Roles (`admin_members.admin_role`)

`is_active_admin()` returns a boolean only and does **not** prove which admin role a user holds. `RouteGuard` requires both `isActiveAdminFlag === true` **and** a non-null `adminRole` before rendering `/admin`:

> **Current Runtime Status:** Because `admin_members` currently has no authenticated table permissions or `SELECT` RLS policies, `resolveOwnAdminRole()` fails closed (`adminRole = null`) and **blocks `/admin` for all administrators at runtime** until a `get_my_admin_role()` RPC or self-read `SELECT` RLS policy is added in Supabase. Even once `/admin` opens, appointment action buttons depend on `appointment_tickets` becoming readable. Provider verification toggles, service mutations, and admin-member management are not yet implemented in `AdminPortalPage.tsx`.

- **`super_admin`:**
  - Intended oversight across organisations, services, requests, appointments, and audit logs.
  - Exclusive access to `propose_appointment_price()` and `confirm_appointment()`.
- **`coordinator` & `support_officer`:**
  - Request and referral coordination (`send_appointment_to_organization()`).
  - Do **not** receive `propose_appointment_price()`, `confirm_appointment()`, or `audit_logs` controls.
- **`auditor`:**
  - Strictly read-only oversight (`organizations`, `services`, `requests`, `appointments`, `audit_logs`).
  - Zero mutation or approval buttons.

---

## 4. Security Boundaries

- **No cross-citizen access:** Citizen queries always scope to `citizenProfile.id` (`auth.uid()`). Ticket codes never expose private citizen data anonymously.
- **No self-escalation:** Neither citizens nor providers can modify `verified`, `member_role`, `admin_role`, or `active` flags from the frontend.
- **No service-role key:** Frontend uses only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
