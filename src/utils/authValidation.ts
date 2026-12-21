import { isClerkAPIResponseError, isClerkRuntimeError } from '@clerk/expo';
import { UserRole } from '../types';

export const AUTH_VALIDATION_MESSAGES = {
  invalidEmail: 'Please enter a valid email address.',
  passwordTooShort: 'Please choose a password with at least 8 characters.',
  passwordsDoNotMatch: "Passwords don't match. Please check both fields.",
  passwordPwned: 'This password has appeared in a data breach. Please choose a different one.',
  passwordNotStrongEnough:
    'Please choose a stronger password with letters, numbers and a symbol.',
  identifierExists: 'An account with this email already exists. Try signing in instead.',
  genericError: 'Something went wrong. Please try again.',
} as const;

export type ValidationField = 'email' | 'password' | 'confirmPassword';

export interface AuthValidationResult<F extends ValidationField = ValidationField> {
  field: F;
  message: string;
}

export interface MappedClerkError {
  code?: string;
  message: string;
  isSessionExists: boolean;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates that an email is non-empty (after trimming) and well-formed.
 */
export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed || !EMAIL_REGEX.test(trimmed)) {
    return AUTH_VALIDATION_MESSAGES.invalidEmail;
  }
  return null;
}

/**
 * Validates password length on the raw un-trimmed string and confirms equality.
 */
export function validatePasswordCreation(
  password: string,
  confirmPassword: string
): AuthValidationResult<'password' | 'confirmPassword'> | null {
  if (password.length < 8) {
    return {
      field: 'password',
      message: AUTH_VALIDATION_MESSAGES.passwordTooShort,
    };
  }

  if (confirmPassword !== password) {
    return {
      field: 'confirmPassword',
      message: AUTH_VALIDATION_MESSAGES.passwordsDoNotMatch,
    };
  }

  return null;
}

/**
 * Runs sign-up validation in strict order (email -> password -> confirm),
 * returning at most one validation message at a time.
 */
export function validateSignUpForm(
  email: string,
  password: string,
  confirmPassword: string
): AuthValidationResult | null {
  const emailErr = validateEmail(email);
  if (emailErr) {
    return { field: 'email', message: emailErr };
  }

  return validatePasswordCreation(password, confirmPassword);
}

/**
 * Checks whether a Clerk error indicates an active session already exists.
 */
export function isClerkSessionExistsError(err: unknown): boolean {
  if (isClerkAPIResponseError(err)) {
    return (err.errors || []).some((item) => {
      const code = item.code?.toLowerCase() || '';
      const msg = `${item.longMessage || ''} ${item.message || ''}`.toLowerCase();
      return code === 'session_exists' || msg.includes('session already exists');
    });
  }

  if (isClerkRuntimeError(err)) {
    const code = err.code?.toLowerCase() || '';
    const msg = (err.message || '').toLowerCase();
    return code === 'session_exists' || msg.includes('session already exists');
  }

  if (err instanceof Error) {
    return err.message.toLowerCase().includes('session already exists');
  }

  return false;
}

/**
 * Maps Clerk sign-up / verification / password-reset errors to calm, specific messages.
 */
export function mapAuthClerkError(
  err: unknown,
  fallback: string = AUTH_VALIDATION_MESSAGES.genericError
): MappedClerkError {
  if (isClerkSessionExistsError(err)) {
    return {
      code: 'session_exists',
      message: 'You are already signed in on this device.',
      isSessionExists: true,
    };
  }

  if (isClerkAPIResponseError(err)) {
    const first = err.errors?.[0];
    const code = first?.code;
    const paramName =
      first?.meta && 'paramName' in first.meta
        ? String((first.meta as { paramName?: unknown }).paramName || '')
        : '';

    switch (code) {
      case 'form_password_length_too_short':
        return {
          code,
          message: AUTH_VALIDATION_MESSAGES.passwordTooShort,
          isSessionExists: false,
        };
      case 'form_password_pwned':
        return {
          code,
          message: AUTH_VALIDATION_MESSAGES.passwordPwned,
          isSessionExists: false,
        };
      case 'form_password_not_strong_enough':
        return {
          code,
          message: AUTH_VALIDATION_MESSAGES.passwordNotStrongEnough,
          isSessionExists: false,
        };
      case 'form_identifier_exists':
        return {
          code,
          message: AUTH_VALIDATION_MESSAGES.identifierExists,
          isSessionExists: false,
        };
      case 'form_param_format_invalid':
        if (!paramName || paramName === 'email_address' || paramName === 'identifier') {
          return {
            code,
            message: AUTH_VALIDATION_MESSAGES.invalidEmail,
            isSessionExists: false,
          };
        }
        break;
      case 'form_code_incorrect':
        return {
          code,
          message: "That verification code didn't match. Please double-check and try again.",
          isSessionExists: false,
        };
      case 'verification_expired':
        return {
          code,
          message: 'This verification code has expired. Tap Resend to get a new code.',
          isSessionExists: false,
        };
      case 'verification_failed':
        return {
          code,
          message: 'Too many attempts were made. Please request a fresh verification code.',
          isSessionExists: false,
        };
      default:
        break;
    }

    const longMessage = first?.longMessage?.trim();
    const shortMessage = first?.message?.trim();
    return {
      code,
      message: longMessage || shortMessage || fallback,
      isSessionExists: false,
    };
  }

  if (isClerkRuntimeError(err)) {
    return {
      code: err.code,
      message: err.message?.trim() || fallback,
      isSessionExists: false,
    };
  }

  if (err instanceof Error && err.message.trim()) {
    return {
      message: err.message.trim(),
      isSessionExists: false,
    };
  }

  return {
    message: fallback,
    isSessionExists: false,
  };
}

/**
 * Resolves the post-authentication route based on user role and student onboarding state.
 */
export function resolvePostAuthRoute(params: {
  role?: UserRole;
  hasTeacherProfile?: boolean;
  onboardingAssessmentCompleted?: boolean;
}): '/(auth)/login' | '/(teacher)/dashboard' | '/(teacher)/onboarding' | '/(student)/assessment' | '/(student)/home' {
  if (params.role === 'ADMIN') {
    return '/(auth)/login';
  }
  if (params.role === 'TEACHER') {
    return params.hasTeacherProfile ? '/(teacher)/dashboard' : '/(teacher)/onboarding';
  }
  return params.onboardingAssessmentCompleted === false
    ? '/(student)/assessment'
    : '/(student)/home';
}
