// ============================================================================
// LUMINA API CLIENT
// Clean abstraction for Clerk JWT + FastAPI communication with offline resilience
// ============================================================================

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  status: number;
}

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

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://api.lumina.learning/v1';

let activeTokenGetter: AuthTokenGetter | null = null;
let activeUnauthorizedHandler: UnauthorizedHandler | null = null;
let handlingUnauthorized = false;

export function setApiAuthHandlers(handlers: {
  getToken: AuthTokenGetter | null;
  onUnauthorized: UnauthorizedHandler | null;
}): void {
  activeTokenGetter = handlers.getToken;
  activeUnauthorizedHandler = handlers.onUnauthorized;
}

async function resolveAuthToken(explicitToken?: string | null, skipCache = false): Promise<string | null> {
  if (activeTokenGetter) {
    try {
      const clerkToken = await activeTokenGetter(skipCache ? { skipCache: true } : undefined);
      if (clerkToken) return clerkToken;
    } catch {
      return explicitToken ?? null;
    }
  }
  return explicitToken ?? null;
}

async function triggerUnauthorizedSignOut(): Promise<void> {
  if (!activeUnauthorizedHandler || handlingUnauthorized) return;
  handlingUnauthorized = true;
  try {
    await activeUnauthorizedHandler();
  } catch {
    // Ignore sign-out errors during 401 handling
  } finally {
    handlingUnauthorized = false;
  }
}

export async function request<T>(
  endpoint: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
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
    token?: string | null;
    timeoutMs?: number;
  },
  hasRetried401: boolean
): Promise<ApiResponse<T>> {
  const { method = 'GET', body, token, timeoutMs = 10000 } = options;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const authToken = await resolveAuthToken(token, hasRetried401);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.status === 401 && !hasRetried401 && activeTokenGetter) {
      const refreshedToken = await resolveAuthToken(null, true);
      if (refreshedToken) {
        return executeRequest<T>(endpoint, { ...options, token: refreshedToken }, true);
      }
      await triggerUnauthorizedSignOut();
      return {
        data: null,
        error: 'Your session has expired. Please sign in again.',
        status: 401,
      };
    }

    if (response.status === 401) {
      await triggerUnauthorizedSignOut();
    }

    if (!response.ok) {
      let friendlyMsg = 'Something went wrong. Please try again.';
      if (response.status === 401) {
        friendlyMsg = 'Your session has expired. Please sign in again.';
      } else if (response.status === 403) {
        friendlyMsg = "You don't have permission to access this resource.";
      } else if (response.status === 404) {
        friendlyMsg = 'The requested resource was not found.';
      } else if (response.status >= 500) {
        friendlyMsg = 'Lumina service is momentarily resting. Please try again shortly.';
      }

      return {
        data: null,
        error: friendlyMsg,
        status: response.status,
      };
    }

    const data = (await response.json()) as T;
    return {
      data,
      error: null,
      status: response.status,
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
      error: 'Check your internet connection and try again.',
      status: 0,
    };
  }
}
