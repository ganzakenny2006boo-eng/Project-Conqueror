# Project Conqueror — Google AI Studio OTP Handover

**Purpose:** Bring the existing Google AI Studio frontend into alignment with the latest approved GitHub authentication changes. This is a focused synchronization task, not a rebuild.

## Source of truth

- Repository: `ganzakenny2006boo-eng/Project-Conqueror`
- Branch: `feature/testing-readiness-auth-privacy`
- Latest relevant commit: `5c487191ac512fd90a9aecd9114cd9d8e6c5f388`
- Frontend OTP-scope commit: `3461f9ee3c1ecd56853f96b328975bec82678e9f`
- Latest GitHub verification workflow: [Run 219 — successful](https://github.com/ganzakenny2006boo-eng/Project-Conqueror/actions/runs/49972597972)

## Files changed in GitHub

1. `src/pages/AuthPage.tsx`
   - Citizen and Supporter (provider) password recovery uses Supabase Auth recovery email and a six-digit numeric code.
   - The code is validated as exactly six digits before verification.
   - The code is verified with `auth.verifyOtp({ email, token, type: 'recovery' })`.
   - After successful verification, the user sets a new password through `auth.updateUser({ password })`, then the recovery session is signed out.
   - Admin OTP recovery was removed from the frontend flow.
   - The “Forgot password” link is hidden on the Admin portal.
   - Admin recovery handlers reject OTP recovery and return to administrator login.

2. `supabase/functions/complete-admin-password-setup/index.ts`
   - Restored the separate administrator initial-password setup process.
   - Requires an authenticated Bearer session and verifies the administrator identity against the database allowlist.
   - Keeps the administrator password minimum at 12 characters.
   - Does not accept or process OTP recovery.
   - Deployed to the existing Supabase project as function version 4 with JWT verification enabled.

## Important implementation boundaries

- OTP password reset is ONLY for Citizens and Supporters/providers.
- OTP password reset is NOT for Administrators.
- Do not change administrator login, administrator invitation, allowlist, administrator membership, or initial administrator password setup.
- Do not add an OTP route to `complete-admin-password-setup`.
- Do not create a new Supabase project, database, repository, or replacement application.
- Do not seed fake citizens, providers, organisations, services, requests, or appointments.
- Do not expose, request, or hardcode secrets. Never put the Supabase service-role key in frontend code.
- The Supabase reset-password email template and actual email delivery have NOT yet been confirmed by an end-to-end test. Do not claim the OTP feature is fully operational until tested.
- The frontend changes are committed on the branch above; this does not by itself prove that the current public website has been deployed with them.

## Google AI Studio master instruction

Use the existing Project Conqueror project and existing codebase. First inspect the current frontend and compare it with the two GitHub source files listed above. Treat the GitHub branch and commits in this handover as the source of truth for this authentication change.

Synchronize the existing application with the GitHub implementation. Preserve all unrelated pages, routes, styling, translations, Supabase integration, environment variable names, and existing functionality. Do not regenerate the project from scratch and do not replace files wholesale unless you have first compared them and can preserve all unrelated changes.

Implement and verify these behaviours:

1. Citizen login: show password recovery; allow the citizen to request a recovery email, enter exactly six numeric digits, verify the code using Supabase Auth recovery verification, enter and confirm a new password, save it through the authenticated recovery session, then sign out and return to normal login.
2. Supporter/provider login: the same six-digit OTP password-reset flow as Citizens.
3. Administrator login: do NOT show a Forgot Password link or OTP recovery option. Do NOT allow the six-digit recovery flow to be used from the administrator portal. Keep the existing administrator invitation and initial-password setup process separate and unchanged.
4. Make sure the recovery tab or any other UI entry point does not expose an Admin OTP recovery screen. If the current UI still displays a generic Recovery tab for Admin, hide it for Admin without changing the Citizen or Supporter experience.
5. Keep all user-facing recovery text in the existing English, Kinyarwanda, and French translation system. Do not add hard-coded English-only user messages where translated strings already exist.
6. Do not change database schema, RLS policies, admin allowlists, user roles, Edge Function secrets, or global Supabase Auth settings without first explaining the exact proposed change and receiving approval.

Before editing, inspect the current source and identify conflicts. Then make the smallest safe changes. Run the project's existing typecheck/build/tests. Report exactly which files changed and whether each check passed. Do not say that real email delivery or the live website works unless you have actually tested it.

## Required final report from Google AI Studio

Return:
- Files inspected.
- Files changed.
- Confirmation that Citizen OTP works in code.
- Confirmation that Supporter/provider OTP works in code.
- Confirmation that Admin OTP is unavailable and administrator setup remains separate.
- Build/test results.
- Any Supabase email-template or deployment action still required.
- A clear distinction between code changes, deployed changes, and end-to-end tested behaviour.
