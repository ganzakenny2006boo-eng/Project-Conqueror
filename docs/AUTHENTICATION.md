# Authentication Architecture — Project Conqueror

Project Conqueror uses **Supabase Auth** exclusively through a unified authentication surface (`/auth`, `/auth/citizen`, `/auth/provider`, `/auth/admin`) that visibly presents Citizen, Support Provider, and Administrator entry points while enforcing server-verified role resolution.

---

## 1. Supported Flows

### Email & Password Sign-In
- Users enter email and password (`client.auth.signInWithPassword`).
- Does **not** demand an OTP on every login.
- After authentication, `AuthContext.resolveUserContext()` checks roles in strict priority order:
  1. `is_active_admin()` + `admin_members.admin_role`
  2. Active `organization_members` membership
  3. `citizens` profile (`id = auth.uid()`)
- Fails closed on any lookup error so a privileged account or failed check is never misclassified as `unassigned` or `citizen`.

### Continue with Google (`signInWithOAuth`)
- Uses `client.auth.signInWithOAuth({ provider: 'google' })`.
- Never grants `provider` or `admin` roles automatically.
- Before allowing an `unassigned` Google user to create a `citizens` record, `AuthPage.tsx` re-verifies `checkIsActiveAdmin()`, `fetchProviderMemberships()`, and `fetchCitizenProfile()` fail-closed, blocking `createCitizenProfile()` if any error or existing privileged role is detected.

### Password Recovery
- Step 1: `client.auth.resetPasswordForEmail()`
- Step 2: `client.auth.verifyOtp({ type: 'recovery' })`
- Step 3: `client.auth.updateUser({ password })`
- During a recovery session (`pc_recovery_session_active` in `sessionStorage` / `PASSWORD_RECOVERY` auth event), `accountKind` resolves to `'recovery_session'`. `RouteGuard` blocks access to all private routes even after page refresh or direct URL entry.
- After saving the new password, `signOut()` terminates the recovery session and returns the user to normal login.

---

## 2. Why OTP-First Citizen Registration Is Currently Blocked

Client-side `signInWithOtp` cannot safely check whether an email already belongs to an existing Citizen, Support Provider, or Administrator without risking:
- Sending login OTPs to existing privileged accounts, or
- Allowing password overwrite (`updateUser`) on an existing account during registration.

**Therefore, `client.auth.signInWithOtp` is intentionally omitted from `AuthPage.tsx` and the email registration form is disabled.**

### Backend Configuration Required to Enable OTP-First Registration
1. Deploy a Supabase Edge Function or Auth Hook that checks `auth.users`, `citizens`, `organization_members`, and `admin_members` before issuing a registration OTP.
2. Reject already-registered Citizen, Provider, and Administrator emails on the server before creating any session.
3. Add database constraints/triggers preventing accounts in `organization_members` or `admin_members` from creating rows in `citizens`.
