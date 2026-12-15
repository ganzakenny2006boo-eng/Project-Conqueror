# Database Contract — Project Conqueror

This frontend connects strictly to the **13 existing Supabase tables** and **6 public RPC functions**. No database tables, columns, triggers, or policies were created, renamed, or altered.

---

## 1. Existing 13 Application Tables

| Table | Primary Columns Used by Frontend | Frontend Usage |
|---|---|---|
| `citizens` | `id`, `full_name`, `preferred_language`, `district`, `created_at` | Citizen profile read/create/update (`id = auth.uid()`). No invented `email` or `phone` columns. |
| `organizations` | `id`, `name`, `description`, `email`, `phone`, `website`, `address`, `verified`, `created_at`, `provider_type` | Public Support Providers directory (`verified = true`), Provider Profile, Admin oversight. |
| `services` | `id`, `organization_id`, `name`, `description`, `category`, `location`, `active`, `created_at` | Public Services directory (`active = true` + `organizations.verified = true`), Citizen service selection, Provider services list, Admin oversight. |
| `requests` | `id`, `citizen_id`, `service_id`, `reference_number`, `description`, `status` (default `Pending`), `created_at`, `updated_at` | Citizen request creation & tracking, Admin request coordination. |
| `consent_records` | `id`, `citizen_id`, `request_id`, `organization_id`, `consent_given`, `consent_text`, `consented_at`, `withdrawn_at`, `created_at` | Citizen referral & consent read visibility (`SELECT`). *(Note: citizen consent creation UI is absent and direct consent withdrawal `UPDATE` lacks confirmed RLS/RPC support.)* |
| `appointment_tickets` | `id`, `ticket_code`, `citizen_id`, `request_id`, `organization_id`, `created_by`, `proposed_appointment_at`, `confirmed_appointment_at`, `appointment_location`, `agreed_price`, `currency`, `price_decision`, `doctor_response`, `status`, `organization_response_notes`, `created_at`, `updated_at`, `organization_response` | **Blocked on read:** table currently lacks direct authenticated `SELECT` permissions/RLS, preventing Citizen, Provider, and Admin portals from loading tickets until `SELECT` RLS or read RPCs are added. |
| `appointment_ticket_history` | `id`, `appointment_ticket_id`, `old_status`, `new_status`, `changed_by`, `notes`, `created_at` | Citizen appointment status timeline. *(Blocked indirectly until `appointment_tickets` returns ticket IDs to query against.)* |
| `request_status_history` | `id`, `request_id`, `old_status`, `new_status`, `changed_by`, `notes`, `created_at` | Citizen request status timeline. |
| `notifications` | `id`, `citizen_id`, `request_id`, `title`, `message`, `channel`, `sent_at`, `read_at`, `created_at` | Private Citizen notifications read-only (`read_at` mark-as-read mutation unconfirmed). |
| `account_notifications` | `id`, `recipient_user_id`, `appointment_ticket_id`, `request_id`, `notification_type`, `title`, `message`, `channel`, `delivery_status`, `read_at`, `sent_at`, `created_at` | Account-level notifications read-only for Citizen & Support Provider portals (`read_at` mark-as-read mutation unconfirmed). |
| `organization_members` | `id`, `organization_id`, `user_id`, `member_role` (`organization_admin`, `doctor`, `staff`), `active`, `created_at` | Provider portal role resolution (`member_role`, never `role`). Fellow staff listing for `organization_admin` depends on org-scoped `SELECT` RLS. |
| `admin_members` | `id`, `user_id`, `admin_role` (`super_admin`, `coordinator`, `support_officer`, `auditor`), `active`, `created_at` | **Blocked on direct read:** `admin_members` currently lacks authenticated `SELECT` grants/RLS, so `resolveOwnAdminRole()` fails closed (`adminRole = null`) and `/admin` cannot open in live mode until fixed. |
| `audit_logs` | `id`, `actor_id`, `action`, `entity_type`, `entity_id`, `details`, `created_at` | Intended for `super_admin` and `auditor` oversight only; currently unreachable because `/admin` is blocked by `admin_members`, and requires confirmed admin `SELECT` RLS + logging triggers. |

---

## 2. Existing Public RPC Functions

All RPC calls in `src/services/supabaseService.ts` match the exact backend names and parameter signatures:

1. `send_appointment_to_organization({ p_ticket_id })` — Admin coordination (`coordinator`, `support_officer`, `super_admin`). *(Wired in `AdminPortalPage.tsx`, but unreachable in UI until `admin_members` and `appointment_tickets` can be read.)*
2. `respond_to_appointment({ p_ticket_id, p_response, p_notes })` — Authorised `organization_admin` with active citizen consent (`Approved`, `Rejected`, `Reschedule requested`). *(Wired in `ProviderPortalPage.tsx`, but unreachable in UI until `appointment_tickets` can be read.)*
3. `propose_appointment_price({ p_ticket_id, p_price, p_currency })` — Authorised `super_admin` only (default currency `RWF`, non-negative `p_price`). *(Wired in `AdminPortalPage.tsx`, but unreachable in UI until `admin_members` and `appointment_tickets` can be read.)*
4. `decide_appointment_price({ p_ticket_id, p_decision })` — Authorised `citizen` owner only (`Accepted` or `Declined`). *(Wired in `CitizenDashboardPage.tsx`, but unreachable in UI until `appointment_tickets` can be read.)*
5. `confirm_appointment({ p_ticket_id, p_confirmed_at, p_location })` — Authorised `super_admin` only. *(Wired in `AdminPortalPage.tsx`, but unreachable in UI until `admin_members` and `appointment_tickets` can be read.)*
6. `is_active_admin()` — Returns boolean indicating active admin membership (does not expose `admin_role`; usable directly today).

---

## 3. Official Appointment Status Enumerations

Exact values preserved without alteration:

- `Draft`
- `Sent to organization`
- `Received by organization`
- `Awaiting doctor response`
- `Awaiting citizen price approval`
- `Awaiting appointment confirmation`
- `Confirmed`
- `Declined by organization`
- `Declined by citizen`
- `Reschedule requested`
- `Completed`
- `Cancelled`
