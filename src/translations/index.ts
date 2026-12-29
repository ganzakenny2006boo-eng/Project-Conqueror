import type { SafeServiceError } from '../services/supabaseService';
import type { LanguageCode } from '../types/database';
import { en } from './en';
import { fr } from './fr';
import { rw } from './rw';
import type { TranslationDictionary } from './types';

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en,
  rw,
  fr,
};

export function getNotificationCopy(
  notificationType: string | null | undefined,
  fallbackTitle: string,
  fallbackMessage: string,
  t: TranslationDictionary
): { title: string; message: string } {
  if (notificationType && t.systemNotifications[notificationType]) {
    return t.systemNotifications[notificationType];
  }
  return { title: fallbackTitle, message: fallbackMessage };
}

export function normalizeLanguage(input?: string | null): LanguageCode {
  if (input === 'rw' || input === 'fr' || input === 'en') {
    return input;
  }
  return 'en';
}

export function formatServiceError(error: SafeServiceError, t: TranslationDictionary): string {
  if (error === 'live_disabled') {
    return t.common.liveDisabledNotice;
  }
  if (error === 'permission_denied') {
    return t.common.permissionDeniedError;
  }
  return t.common.requestFailedError;
}

export function mapAuthError(err: { message?: string; code?: string } | null | undefined, t: TranslationDictionary): string {
  const msg = (err?.message ?? '').toLowerCase();
  const code = (err?.code ?? '').toLowerCase();

  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return t.auth.errors.invalidCredentials;
  }
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return t.auth.errors.emailNotConfirmed;
  }
  if (code === 'invalid_callback_url' || msg.includes('smtp') || msg.includes('verification email') || msg.includes('email could not be sent') || msg.includes('failed to send email') || msg.includes('email delivery')) {
    return t.auth.errors.emailSendFailed;
  }
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || msg.includes('rate limit')) {
    return t.auth.errors.rateLimit;
  }
  if (code === 'otp_expired' || code === 'bad_jwt' || code === 'invalid_token' || msg.includes('expired') || msg.includes('has expired')) {
    return t.auth.errors.expiredCode;
  }
  if (msg.includes('invalid') || msg.includes('token') || msg.includes('recovery link') || msg.includes('email link')) {
    return t.auth.errors.invalidCode;
  }
  return t.auth.errors.genericAuthError;
}
