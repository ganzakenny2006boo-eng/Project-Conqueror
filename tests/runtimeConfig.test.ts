import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRuntimeConfig } from '../server.js';

test('runtime configuration exposes only public Neon frontend settings', () => {
  const config = buildRuntimeConfig({
    VITE_NEON_AUTH_URL: 'https://auth.example.neon.tech/app/auth',
    VITE_NEON_DATA_API_URL: 'https://api.example.neon.tech/app/rest/v1',
    VITE_NEON_EVIDENCE_API_URL: 'https://evidence.example.neon.tech',
    VITE_NEON_ENABLE_LIVE: 'true',
    DATABASE_URL: 'must-never-be-exposed',
    GEMINI_API_KEY: 'must-never-be-exposed',
  });

  assert.deepEqual(config, {
    VITE_NEON_AUTH_URL: 'https://auth.example.neon.tech/app/auth',
    VITE_NEON_DATA_API_URL: 'https://api.example.neon.tech/app/rest/v1',
    VITE_NEON_EVIDENCE_API_URL: 'https://evidence.example.neon.tech',
    VITE_NEON_ENABLE_LIVE: 'true',
  });
});

test('runtime configuration keeps live mode disabled unless explicitly enabled', () => {
  assert.deepEqual(buildRuntimeConfig({}), {});
  assert.deepEqual(buildRuntimeConfig({
    VITE_NEON_AUTH_URL: 'https://auth.example.neon.tech/app/auth',
    VITE_NEON_DATA_API_URL: 'https://api.example.neon.tech/app/rest/v1',
    VITE_NEON_ENABLE_LIVE: 'false',
  }), {
    VITE_NEON_AUTH_URL: 'https://auth.example.neon.tech/app/auth',
    VITE_NEON_DATA_API_URL: 'https://api.example.neon.tech/app/rest/v1',
    VITE_NEON_ENABLE_LIVE: 'false',
  });
});
