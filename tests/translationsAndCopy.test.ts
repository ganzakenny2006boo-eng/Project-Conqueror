import assert from 'node:assert/strict';
import test from 'node:test';
import { formatServiceError, mapAuthError, TRANSLATIONS } from '../src/translations';

function collectKeysAndStrings(
  obj: unknown,
  prefix = ''
): { keys: string[]; strings: { path: string; value: string }[] } {
  const keys: string[] = [];
  const strings: { path: string; value: string }[] = [];

  if (typeof obj === 'string') {
    strings.push({ path: prefix, value: obj });
    return { keys, strings };
  }

  if (Array.isArray(obj)) {
    keys.push(`${prefix}[len=${obj.length}]`);
    obj.forEach((item, idx) => {
      const res = collectKeysAndStrings(item, `${prefix}[${idx}]`);
      keys.push(...res.keys);
      strings.push(...res.strings);
    });
    return { keys, strings };
  }

  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      const nextPrefix = prefix ? `${prefix}.${k}` : k;
      keys.push(nextPrefix);
      const res = collectKeysAndStrings(v, nextPrefix);
      keys.push(...res.keys);
      strings.push(...res.strings);
    }
  }

  return { keys, strings };
}

test('English, Kinyarwanda, and French translations have exact key and array-length parity', () => {
  const enStruct = collectKeysAndStrings(TRANSLATIONS.en);
  const rwStruct = collectKeysAndStrings(TRANSLATIONS.rw);
  const frStruct = collectKeysAndStrings(TRANSLATIONS.fr);

  assert.deepEqual(rwStruct.keys, enStruct.keys);
  assert.deepEqual(frStruct.keys, enStruct.keys);
});

test('all user-facing copy in en, rw, and fr is free of raw technical or database terminology', () => {
  const forbiddenPattern =
    /VITE_|Supabase|\bRLS\b|Row Level Security|\bRPC\b|Edge Function|auth\.users|admin_members|organization_members|appointment_tickets|consent_records|audit_logs|provider_applications|organization_invitations|assigned_member_id|is_active_admin|get_my_admin_role|propose_appointment_price|confirm_appointment|withdraw_consent|organization_can_access_ticket|signInWithOtp|organizations\.|\bSQL\b|\bdatabase\b|\bbackend\b|\bstack trace\b/i;

  for (const lang of ['en', 'rw', 'fr'] as const) {
    const { strings } = collectKeysAndStrings(TRANSLATIONS[lang], lang);
    for (const entry of strings) {
      assert.equal(
        forbiddenPattern.test(entry.value),
        false,
        `Forbidden technical term found at ${entry.path}: "${entry.value}"`
      );
    }
  }
});

test('service and auth error formatters return non-technical localized messages in all 3 languages', () => {
  for (const lang of ['en', 'rw', 'fr'] as const) {
    const t = TRANSLATIONS[lang];
    assert.equal(formatServiceError('live_disabled', t), t.common.liveDisabledNotice);
    assert.equal(formatServiceError('permission_denied', t), t.common.permissionDeniedError);
    assert.equal(formatServiceError('unavailable', t), t.common.requestFailedError);

    assert.equal(
      mapAuthError({ code: 'invalid_credentials', message: 'Invalid login credentials' }, t),
      t.auth.errors.invalidCredentials
    );
    assert.equal(
      mapAuthError({ message: 'Token has expired or is invalid' }, t),
      t.auth.errors.expiredCode
    );
    assert.equal(
      mapAuthError({ message: 'Invalid OTP code' }, t),
      t.auth.errors.invalidCode
    );
  }
});


test('translated messages preserve every runtime placeholder across all 3 languages', () => {
  const languages = ['en', 'rw', 'fr'] as const;
  const collected = Object.fromEntries(
    languages.map((lang) => [lang, collectKeysAndStrings(TRANSLATIONS[lang]).strings])
  ) as Record<(typeof languages)[number], { path: string; value: string }[]>;

  const placeholders = (value: string) =>
    [...value.matchAll(/\\{([a-zA-Z0-9_]+)\\}/g)]
      .map((match) => match[0])
      .sort();

  const englishByPath = new Map(collected.en.map((entry) => [entry.path, entry.value]));

  for (const lang of ['rw', 'fr'] as const) {
    for (const entry of collected[lang]) {
      const englishValue = englishByPath.get(entry.path);
      assert.notEqual(englishValue, undefined, `Missing English source at ${entry.path}`);
      assert.deepEqual(
        placeholders(entry.value),
        placeholders(englishValue!),
        `Runtime placeholders differ in ${lang} at ${entry.path}`
      );
    }
  }
});
