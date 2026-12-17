import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRuntimeConfig } from '../server.js';

test('runtime configuration exposes only the three public frontend Supabase settings', () => {
  const config = buildRuntimeConfig({
    VITE_SUPABASE_URL: 'https://example.supabase.co',
    VITE_SUPABASE_ANON_KEY: 'public-anon-key',
    VITE_SUPABASE_ENABLE_LIVE: 'true',
    SUPABASE_SERVICE_ROLE_KEY: 'must-never-be-exposed',
    GEMINI_API_KEY: 'must-never-be-exposed',
  });

  assert.deepEqual(config, {
    VITE_SUPABASE_URL: 'https://example.supabase.co',
    VITE_SUPABASE_ANON_KEY: 'public-anon-key',
    VITE_SUPABASE_ENABLE_LIVE: 'true',
  });
});

test('runtime configuration keeps live mode disabled unless explicitly enabled', () => {
  assert.deepEqual(buildRuntimeConfig({}), {});
  assert.deepEqual(buildRuntimeConfig({
    VITE_SUPABASE_URL: 'https://example.supabase.co',
    VITE_SUPABASE_ANON_KEY: 'public-anon-key',
    VITE_SUPABASE_ENABLE_LIVE: 'false',
  }), {
    VITE_SUPABASE_URL: 'https://example.supabase.co',
    VITE_SUPABASE_ANON_KEY: 'public-anon-key',
    VITE_SUPABASE_ENABLE_LIVE: 'false',
  });
});
