// Thin fetch wrapper around the NestJS API (see docs/api/openapi.yaml).
// Auth header wiring lands in Phase 6.
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3003/api';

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
    throw new Error(`API request failed: ${res.status} ${res.statusText}`);
  }

  return res.json() as Promise<T>;
}
