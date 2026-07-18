'use client';

import { useCallback } from 'react';
import { useAuth } from '@/lib/auth-context';
import { authedFetch } from '@/services/api-client';

// Every portal page's data-fetching goes through this — attaches the
// current access token automatically so call sites never juggle it
// themselves. Assumes it's only used inside RequireAuth, where accessToken
// is guaranteed non-null by the time children render.
export function usePortalApi() {
  const { accessToken } = useAuth();

  const portalFetch = useCallback(
    <T,>(path: string, init?: RequestInit) => authedFetch<T>(path, accessToken as string, init),
    [accessToken],
  );

  return { portalFetch };
}
