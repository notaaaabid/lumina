// ============================================================================
// LUMINA API CLIENT
// Clean abstraction for Clerk + FastAPI communication with offline resilience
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

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://api.lumina.learning/v1';

export async function request<T>(
  endpoint: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: any;
    token?: string | null;
    timeoutMs?: number;
  } = {}
): Promise<ApiResponse<T>> {
  const { method = 'GET', body, token, timeoutMs = 10000 } = options;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    // In production, this reaches the FastAPI backend.
    // If running in development without a live backend instance,
    // this handles network errors cleanly and yields a graceful fallback.
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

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
  } catch (err: any) {
    clearTimeout(timeoutId);

    if (err.name === 'AbortError') {
      return {
        data: null,
        error: 'The request took a little too long. Check your connection and try again.',
        status: 408,
      };
    }

    // Network offline or failed connection
    return {
      data: null,
      error: 'Check your internet connection and try again.',
      status: 0,
    };
  }
}
