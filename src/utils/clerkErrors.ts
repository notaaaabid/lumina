import { isClerkAPIResponseError, isClerkRuntimeError } from '@clerk/expo';

export const ACCOUNT_DISABLED_MESSAGE =
  'This account is no longer active. Please contact Lumina if you think this is a mistake.';

const DISABLED_ACCOUNT_CODES = new Set([
  'user_banned',
  'user_locked',
  'user_deactivated',
  'account_banned',
  'account_locked',
  'account_disabled',
]);

const FRIENDLY_CODE_MESSAGES: Record<string, string> = {
  user_banned: ACCOUNT_DISABLED_MESSAGE,
  user_locked: ACCOUNT_DISABLED_MESSAGE,
  user_deactivated: ACCOUNT_DISABLED_MESSAGE,
  account_banned: ACCOUNT_DISABLED_MESSAGE,
  account_locked: ACCOUNT_DISABLED_MESSAGE,
  account_disabled: ACCOUNT_DISABLED_MESSAGE,
  form_password_incorrect: "That email or password didn't match. Take your time and try again.",
  form_identifier_not_found: "We couldn't find an account with that email address.",
  form_param_format_invalid: 'Please check that your email address is entered correctly.',
  form_password_pwned: 'Please choose a stronger, unique password to keep your account safe.',
  form_password_length_too_short: 'Please choose a password with at least 8 characters.',
  form_password_validation_failed: 'Please choose a stronger password that meets the security requirements.',
  form_identifier_exists: 'An account with this email already exists. Try signing in instead.',
  form_code_incorrect: "That verification code didn't match. Please double-check and try again.",
  verification_expired: 'This verification code has expired. Tap Resend to get a new code.',
  verification_failed: 'Too many attempts were made. Please request a fresh verification code.',
  session_exists: 'You are already signed in on this device.',
  session_reverification_required:
    'For your security, please log out and sign back in before deleting your account.',
  too_many_requests: 'Too many requests right now. Please wait a moment and try again.',
  network_error: 'Unable to connect right now. Check your internet connection and try again.',
};

export interface ParsedClerkError {
  code?: string;
  message: string;
  isAccountDisabled?: boolean;
}

export function isAccountDisabledClerkCode(code?: string): boolean {
  return Boolean(code && DISABLED_ACCOUNT_CODES.has(code));
}

export function parseClerkError(err: unknown, fallback = 'Something went wrong. Please try again.'): ParsedClerkError {
  if (isClerkAPIResponseError(err)) {
    const first = err.errors?.[0];
    const code = first?.code;
    if (code && FRIENDLY_CODE_MESSAGES[code]) {
      return {
        code,
        message: FRIENDLY_CODE_MESSAGES[code],
        isAccountDisabled: DISABLED_ACCOUNT_CODES.has(code),
      };
    }
    const rawMsg = first?.longMessage || first?.message || err.message;
    const isBannedOrLockedMsg =
      typeof rawMsg === 'string' &&
      /\b(banned|locked|deactivated|disabled)\b/i.test(rawMsg);
    if (isBannedOrLockedMsg) {
      return {
        code,
        message: ACCOUNT_DISABLED_MESSAGE,
        isAccountDisabled: true,
      };
    }
    return {
      code,
      message: rawMsg && rawMsg.trim().length > 0 ? rawMsg : fallback,
    };
  }

  if (isClerkRuntimeError(err)) {
    const code = err.code;
    if (code && FRIENDLY_CODE_MESSAGES[code]) {
      return {
        code,
        message: FRIENDLY_CODE_MESSAGES[code],
        isAccountDisabled: DISABLED_ACCOUNT_CODES.has(code),
      };
    }
    return {
      code,
      message: err.message || fallback,
    };
  }

  if (err instanceof Error && err.message) {
    return { message: err.message };
  }

  return { message: fallback };
}
