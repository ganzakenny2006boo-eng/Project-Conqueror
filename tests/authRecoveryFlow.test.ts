import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const authPage = readFileSync(new URL('../src/pages/AuthPage.tsx', import.meta.url), 'utf8');
const backendClient = readFileSync(new URL('../src/lib/backendClient.ts', import.meta.url), 'utf8');

test('password recovery uses the supported Neon Supabase adapter method', () => {
  assert.match(authPage, /client\.auth\.resetPasswordForEmail\(/);
  assert.match(authPage, /typeof client\.auth\.resetPasswordForEmail !== 'function'/);
  assert.doesNotMatch(authPage, /client\.auth\.requestPasswordReset\(/);
});

test('password recovery link returns to the app reset route with the selected portal', () => {
  assert.match(authPage, /new URL\('\/auth\/reset-password', window\.location\.origin\)/);
  assert.match(authPage, /redirectTo\.searchParams\.set\('portal', portalEntry\)/);
});

test('password reset completion uses the one-time Better Auth token', () => {
  assert.match(backendClient, /betterAuth\.resetPassword\(\{ token, newPassword \}\)/);
});

test('forgot-password action carries the entered login email into recovery', () => {
  assert.match(authPage, /setRecEmail\(loginEmail\.trim\(\)\)/);
});

test('production Neon endpoints are available on static Vercel deployments without Express runtime config', () => {
  assert.match(backendClient, /DEFAULT_NEON_AUTH_URL = 'https:\/\/ep-wild-smoke-bg4f97l5\.neonauth\.c-9\.eu-central-1\.aws\.neon\.tech\/project_conqueror\/auth'/);
  assert.match(backendClient, /DEFAULT_NEON_DATA_API_URL = 'https:\/\/ep-wild-smoke-bg4f97l5\.apirest\.c-9\.eu-central-1\.aws\.neon\.tech\/project_conqueror\/rest\/v1'/);
  assert.match(backendClient, /configuredLiveFlag === undefined[\s\S]*?\? true/);
});
