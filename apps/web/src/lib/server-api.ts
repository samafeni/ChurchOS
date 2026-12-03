// Server Components run on the server, so they should call the API
// container directly rather than bouncing through Nginx — API_INTERNAL_URL
// is that direct address (e.g. http://api:3003/api in Docker), separate
// from NEXT_PUBLIC_API_URL which the browser uses for client-side calls.
const PUBLIC_API = process.env.NEXT_PUBLIC_API_URL;
const API_INTERNAL_URL =
  process.env.API_INTERNAL_URL || (PUBLIC_API && !PUBLIC_API.startsWith('/') ? PUBLIC_API : 'http://localhost:3003/api');

// The homepage must still render — with honest empty states — if the API
// is briefly unreachable, rather than 500ing the whole page over one
// section's data. Every caller gets `fallback` instead of a thrown error.
export async function serverFetch<T>(path: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(`${API_INTERNAL_URL}${path}`, { next: { revalidate: 60 } });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}
