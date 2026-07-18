// Thin fetch wrapper around the NestJS API (see docs/api/openapi.yaml).
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3003/api';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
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
    throw new ApiError(res.status, `API request failed: ${res.status} ${res.statusText}`);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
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
