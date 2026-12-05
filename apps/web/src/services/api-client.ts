// Thin fetch wrapper around the NestJS API (see docs/api/openapi.yaml).
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3003/api';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    // The API's own explanation (e.g. "Please save your address first"),
    // safe to show to the person.
    public detail?: string,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
    credentials: 'include',
  });

  if (!res.ok) {
    let detail: string | undefined;
    try {
      const body = await res.json();
      detail = Array.isArray(body?.message) ? body.message[0] : typeof body?.message === 'string' ? body.message : undefined;
    } catch {
      detail = undefined;
    }
    throw new ApiError(res.status, `API request failed: ${res.status} ${res.statusText}`, detail);
  }

  // Some endpoints (password reset, forgot password) answer with no body.
  // Parsing an empty body as JSON throws, which made a successful request
  // look like a failure.
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

// Attaches the short-lived access token — used for every portal call. The
// refresh token itself never touches JS; it's an httpOnly cookie the
// browser sends automatically to /auth/refresh.
export async function authedFetch<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  return apiFetch<T>(path, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
  });
}
