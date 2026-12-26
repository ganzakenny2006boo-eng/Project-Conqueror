import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const authPage = readFileSync(new URL('../src/pages/AuthPage.tsx', import.meta.url), 'utf8');
const homePage = readFileSync(new URL('../src/pages/HomePage.tsx', import.meta.url), 'utf8');
const providerApplyPage = readFileSync(new URL('../src/pages/ProviderApplyPage.tsx', import.meta.url), 'utf8');

test('citizen home page exposes a direct create-account action', () => {
  assert.match(homePage, /to="\/auth\/citizen\?mode=register"/);
});

test('direct registration links open the registration tab for citizen and provider portals', () => {
  assert.match(authPage, /const requestedMode = params\.get\('mode'\)/);
  assert.match(authPage, /requestedMode === 'register' && requestedPortal !== 'admin' && initialPortal !== 'admin'/);
  assert.match(providerApplyPage, /to="\/auth\/provider\?mode=register"/);
});

test('administrator recovery can be opened directly without exposing registration', () => {
  assert.match(authPage, /requestedMode === 'recovery'/);
  assert.match(authPage, /requestedMode === 'register' && requestedPortal !== 'admin' && initialPortal !== 'admin'/);
});

test('administrator sign-in never exposes self-registration through a registration query', () => {
  assert.match(authPage, /requestedMode === 'register' && requestedPortal !== 'admin' && initialPortal !== 'admin'/);
  assert.match(authPage, /\['citizen', 'provider'\]\.includes\(portalEntry\)/);
});
