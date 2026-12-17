# Project Conqueror — password recovery email configuration

The application uses Supabase Auth's supported password-recovery OTP flow:

1. The client calls `auth.resetPasswordForEmail(email, { redirectTo })`.
2. The Supabase **Reset Password** email template must contain `{{ .Token }}` (not only `{{ .ConfirmationURL }}`) so the user receives the recovery OTP.
3. The client calls `auth.verifyOtp({ email, token, type: 'recovery' })`.
4. Only after successful verification does the app show the new-password form.
5. The app calls `auth.updateUser({ password })` while the recovery session is active, then signs out.

## Supabase Dashboard configuration required

Open **Authentication → Email Templates → Reset Password**.

Set the subject to:

`Your Project Conqueror password reset code`

Set the body to:

```html
<h2>Project Conqueror password reset</h2>
<p>Use this six-digit code to verify your identity and create a new password:</p>
<p style="font-size:28px;font-weight:700;letter-spacing:8px">{{ .Token }}</p>
<p>This code expires according to your Supabase email OTP expiry setting and can only be used once.</p>
<p>If you did not request this, you can ignore this email.</p>
```

In **Authentication → Providers → Email**, verify the email OTP length is **6 digits** and set the email OTP expiry to **300 seconds** (5 minutes), if the project dashboard exposes those settings. Supabase's Auth service enforces token expiry and one-time use.

Keep Supabase's built-in email send/rate limits enabled. The application additionally disables its resend button for 60 seconds after a successful request. Do not disable the platform rate limits.

## Important

The connected Supabase project tools available to this implementation can inspect the project and database, but do not expose a supported action for editing hosted Auth email templates or hosted Auth provider settings. Therefore the application code and this exact template are prepared, but a project owner must save the template and confirm the Auth OTP length/expiry in the Supabase Dashboard. No database migration is needed.


## Administrator first-password setup by six-digit OTP

For an allowlisted administrator whose account is marked `must_change_password`, the administrator login recovery flow now submits the email, six-digit recovery token, and chosen password to the `complete-admin-password-setup` Edge Function. The function verifies the one-time recovery token with Supabase Auth on the server, checks `is_allowlisted_admin_identity()`, confirms the Auth account still requires initial setup, then updates the password and trusted Auth metadata together. The function performs its own authentication checks; deploy it with gateway JWT verification disabled only because it verifies either a one-time recovery OTP or a valid bearer session internally. Never remove those checks.

Administrator password length is at least 12 characters. The six-digit token is single-use and expires according to Supabase Auth settings.
