// ============================================================================
// LUMINA API CLIENT
// Clean abstraction for Clerk JWT + backend communication with offline resilience
// ============================================================================

import NetInfo from '@react-native-community/netinfo';
import { getClerkInstance } from '@clerk/expo';

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  status: number;
  code?: string;
  etag?: string;
}

export const ACCOUNT_DISABLED_ERROR_MESSAGE =
  'This account is no longer active. Please contact Lumina if you think this is a mistake.';

export class LuminaApiError extends Error {
  constructor(
    public override message: string,
    public status: number = 400,
    public userFriendlyMessage: string = 'Something went wrong. Please try again.'
  ) {
    super(message);
    this.name = 'LuminaApiError';
  }
}

export type AuthTokenGetter = (options?: { skipCache?: boolean }) => Promise<string | null>;
export type UnauthorizedHandler = () => Promise<void> | void;
export type AccountDisabledHandler = (info?: {
  status: number;
  code: string;
  message?: string;
}) => Promise<void> | void;
export type SyncErrorHandler = (message: string) => void;

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://api.lumina.learning/v1';

let activeTokenGetter: AuthTokenGetter | null = null;
let activeUnauthorizedHandler: UnauthorizedHandler | null = null;
let activeAccountDisabledHandler: AccountDisabledHandler | null = null;
let activeSyncErrorHandler: SyncErrorHandler | null = null;
let handlingUnauthorized = false;
let hasSignedOutFor401 = false;
let handlingAccountDisabled = false;
let hasTriggeredAccountDisabled = false;

export function setApiAuthHandlers(handlers: {
  getToken: AuthTokenGetter | null;
  onUnauthorized: UnauthorizedHandler | null;
  onAccountDisabled?: AccountDisabledHandler | null;
}): void {
  activeTokenGetter = handlers.getToken;
  activeUnauthorizedHandler = handlers.onUnauthorized;
  if (handlers.onAccountDisabled !== undefined) {
    activeAccountDisabledHandler = handlers.onAccountDisabled;
  }
}

export function resetUnauthorizedState(): void {
  hasSignedOutFor401 = false;
}

export function resetAccountDisabledState(): void {
  hasTriggeredAccountDisabled = false;
  handlingAccountDisabled = false;
}

export function setApiSyncErrorHandler(handler: SyncErrorHandler | null): void {
  activeSyncErrorHandler = handler;
}

export function reportApiSyncError(message: string): void {
  if (activeSyncErrorHandler) {
    activeSyncErrorHandler(message);
  }
}

export async function isDeviceOnline(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    if (state.isConnected === false) return false;
    if (state.isInternetReachable === false) return false;
    return true;
  } catch {
    return true;
  }
}

function hasActiveClerkSession(): boolean {
  try {
    return Boolean(getClerkInstance()?.session);
  } catch {
    return true;
  }
}

async function resolveAuthToken(
  explicitToken?: string | null,
  skipCache = false
): Promise<string | null> {
  if (explicitToken) {
    return explicitToken;
  }

  const opts = skipCache ? { skipCache: true } : undefined;

  if (activeTokenGetter) {
    try {
      const clerkToken = await activeTokenGetter(opts);
      if (clerkToken) return clerkToken;
    } catch {
      // Fall through to Clerk singleton
    }
  }

  try {
    const clerk = getClerkInstance();
    const directToken = await clerk?.session?.getToken(opts);
    if (directToken) return directToken;
  } catch {
    // Clerk may not be initialized yet or has no active session
  }

  return null;
}

async function triggerUnauthorizedSignOutIfNoClerkSession(): Promise<void> {
  // Never sign the user out because of offline/network token refresh issues when Clerk has a session
  if (hasActiveClerkSession()) return;
  if (!activeUnauthorizedHandler || handlingUnauthorized || hasSignedOutFor401) return;
  handlingUnauthorized = true;
  hasSignedOutFor401 = true;
  try {
    await activeUnauthorizedHandler();
  } catch {
    // Ignore sign-out errors
  } finally {
    handlingUnauthorized = false;
  }
}

async function triggerAccountDisabledOnce(serverMessage?: string): Promise<void> {
  if (hasTriggeredAccountDisabled || handlingAccountDisabled) return;
  handlingAccountDisabled = true;
  hasTriggeredAccountDisabled = true;
  try {
    if (activeAccountDisabledHandler) {
      await activeAccountDisabledHandler({
        status: 403,
        code: 'ACCOUNT_DISABLED',
        message: serverMessage,
      });
    }
  } catch {
    // Ignore handler errors
  } finally {
    handlingAccountDisabled = false;
  }
}

export async function request<T>(
  endpoint: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    headers?: Record<string, string>;
    token?: string | null;
    timeoutMs?: number;
  } = {}
): Promise<ApiResponse<T>> {
  return executeRequest<T>(endpoint, options, false);
}

async function executeRequest<T>(
  endpoint: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    headers?: Record<string, string>;
    token?: string | null;
    timeoutMs?: number;
  },
  hasRetried401: boolean
): Promise<ApiResponse<T>> {
  const { method = 'GET', body, headers: extraHeaders, token, timeoutMs = 10000 } = options;

  if (hasTriggeredAccountDisabled) {
    return {
      data: null,
      error: ACCOUNT_DISABLED_ERROR_MESSAGE,
      status: 403,
      code: 'ACCOUNT_DISABLED',
    };
  }

  const online = await isDeviceOnline();
  if (!online) {
    return {
      data: null,
      error: "You're offline. Please check your internet connection and try again.",
      status: 0,
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const authToken = await resolveAuthToken(token, hasRetried401);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(extraHeaders || {}),
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const url = `${API_BASE_URL}${endpoint}`;

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.status === 304) {
      const responseEtag = response.headers?.get?.('etag') || undefined;
      return {
        data: null,
        error: null,
        status: 304,
        ...(responseEtag ? { etag: responseEtag } : {}),
      };
    }

    if (response.status === 401 && !hasRetried401) {
      const stillOnline = await isDeviceOnline();
      if (!stillOnline) {
        return {
          data: null,
          error: "You're offline. Syncing will resume once you're back online.",
          status: 0,
        };
      }

      const refreshedToken = await resolveAuthToken(null, true);
      if (refreshedToken) {
        return executeRequest<T>(endpoint, { ...options, token: refreshedToken }, true);
      }

      await triggerUnauthorizedSignOutIfNoClerkSession();
      return {
        data: null,
        error: 'Unable to refresh your session token right now.',
        status: 401,
      };
    }

    if (response.status === 401) {
      await triggerUnauthorizedSignOutIfNoClerkSession();
    }

    if (!response.ok) {
      const rawText = await response.text().catch(() => '');
      let serverMsg = '';
      let serverCode = '';
      if (rawText) {
        try {
          const parsed = JSON.parse(rawText) as {
            message?: string | string[];
            error?: string;
            code?: string;
          };
          if (typeof parsed?.code === 'string') {
            serverCode = parsed.code;
          }
          if (Array.isArray(parsed?.message)) {
            serverMsg = parsed.message.filter((m) => typeof m === 'string').join('; ');
          } else if (typeof parsed?.message === 'string') {
            serverMsg = parsed.message;
          } else if (typeof parsed?.error === 'string') {
            serverMsg = parsed.error;
          }
        } catch {
          serverMsg = rawText.trim();
        }
      }

      if (response.status === 403 && serverCode === 'ACCOUNT_DISABLED') {
        await triggerAccountDisabledOnce(serverMsg);
        return {
          data: null,
          error: ACCOUNT_DISABLED_ERROR_MESSAGE,
          status: 403,
          code: 'ACCOUNT_DISABLED',
        };
      }

      let friendlyMsg = serverMsg || 'Something went wrong. Please try again.';
      if (response.status === 401) {
        friendlyMsg = 'Authentication paused. Please check your connection or try again.';
      } else if (response.status === 403) {
        friendlyMsg = serverMsg || "You don't have permission to access this resource.";
      } else if (response.status === 404) {
        friendlyMsg = serverMsg || 'The requested resource was not found.';
      } else if (response.status >= 500) {
        friendlyMsg = serverMsg
          ? `Lumina service error (${response.status}): ${serverMsg}`
          : 'Lumina service is momentarily resting. Please try again shortly.';
      }

      return {
        data: null,
        error: friendlyMsg,
        status: response.status,
        ...(serverCode ? { code: serverCode } : {}),
      };
    }

    const responseEtag = response.headers?.get?.('etag') || undefined;
    const text = await response.text();
    const data = (text ? JSON.parse(text) : undefined) as T;
    return {
      data,
      error: null,
      status: response.status,
      ...(responseEtag ? { etag: responseEtag } : {}),
    };
  } catch (err: unknown) {
    clearTimeout(timeoutId);

    if (err instanceof Error && err.name === 'AbortError') {
      return {
        data: null,
        error: 'The request took a little too long. Check your connection and try again.',
        status: 408,
      };
    }

    return {
      data: null,
      error: "You're offline. Please check your internet connection and try again.",
      status: 0,
    };
  }
}
