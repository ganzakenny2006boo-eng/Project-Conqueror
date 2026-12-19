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

## 2. Citizen Registration (Email and Password)

The current citizen registration form uses `client.auth.signUp()` with email and password. It stores the requested citizen profile fields as Auth user metadata and redirects email confirmation to `/auth/citizen`. When Supabase requires email confirmation, the user must confirm the email before a session is established. Once authenticated, `AuthContext` checks administrator and provider memberships first, then provisions the citizen profile from the registration metadata through the self-owned profile path.

The application does not use OTP-first registration via `client.auth.signInWithOtp()`. This avoids treating a password-reset OTP as a registration credential or allowing a registration flow to overwrite an existing account password. Registration and recovery remain separate flows.

The citizen email/password registration path must continue to be tested against the project's actual Supabase email-confirmation settings and redirect allowlist before production launch.
