'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, authedFetch, ApiError } from '@/services/api-client';
import type { RoleName } from '@churchos/shared-types';

export interface SessionPerson {
  sub: string;
  email: string;
  roles: RoleName[];
  // The church requires two-step sign-in for staff and this staff member
  // hasn't set it up yet, so their admin access is on hold.
  staffSetupRequired?: boolean;
}

// The minimal profile fields the portal chrome (header, dashboard greeting)
// needs everywhere — fetched once here rather than separately by every
// page that wants a name or photo.
export interface SessionProfile {
  firstName: string;
  lastName: string;
  photoUrl: string | null;
  memberNumber: string | null;
  createdAt: string;
  trainingStreak: number;
  referralCode: string;
  phone: string | null;
}

interface LoginResult {
  requires2FA: boolean;
  loginToken?: string;
  roles?: RoleName[];
  staffSetupRequired?: boolean;
}

interface AuthContextValue {
  person: SessionPerson | null;
  profile: SessionProfile | null;
  accessToken: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  verifyTwoFactor: (loginToken: string, code: string) => Promise<RoleName[]>;
  logout: (opts?: { to?: string }) => Promise<void>;
  reloadSession: () => Promise<SessionPerson | null>;
  refreshProfile: () => Promise<void>;
}

// The idle sign-out (IdleGuard) keeps the last activity time here; a fresh
// sign-in starts the clock again and signing out clears it.
const ACTIVE_KEY = 'churchos.lastActive';
const markActive = (on: boolean) => {
  try {
    if (on) localStorage.setItem(ACTIVE_KEY, String(Date.now()));
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    /* private mode */
  }
};

const AuthContext = createContext<AuthContextValue | null>(null);

// Drop the public header's "signed in" hint (see middleware) once the session is gone.
function clearSignedInHint() {
  try {
    document.cookie = 'signedIn=; Max-Age=0; path=/';
  } catch {
    /* not in a browser */
  }
}

// Access tokens live in memory only (this state), never localStorage —
// deliberately, so an XSS bug can't exfiltrate a persistent credential.
// The cost is a brief loading flash on every hard refresh while this
// silently re-authenticates via the httpOnly refresh cookie; accepted as
// the right trade-off for a member portal handling pastoral/financial data.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [person, setPerson] = useState<SessionPerson | null>(null);
  const [profile, setProfile] = useState<SessionProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  // Refresh tokens rotate on every use (one-time-use) — if React Strict
  // Mode's dev-only double-invoke fires this mount effect twice, the second
  // call arrives with a cookie the first call already rotated away,
  // 401s, and would otherwise bounce a genuinely logged-in user back to
  // /login. This ref makes the effect body run at most once per mount,
  // Strict Mode or not.
  const hasAttemptedRefresh = useRef(false);

  const loadSession = useCallback(async (token: string) => {
    const [me, myProfile] = await Promise.all([
      apiFetch<SessionPerson>('/auth/me', { headers: { Authorization: `Bearer ${token}` } }),
      authedFetch<SessionProfile>('/people/me', token),
    ]);
    setPerson(me);
    setProfile(myProfile);
    setAccessToken(token);
    return me;
  }, []);

  useEffect(() => {
    if (hasAttemptedRefresh.current) return;
    hasAttemptedRefresh.current = true;

    (async () => {
      try {
        const { accessToken: token } = await apiFetch<{ accessToken: string }>('/auth/refresh', { method: 'POST' });
        await loadSession(token);
      } catch {
        // No valid session — portal layout's redirect handles sending
        // the user to /login, this just means "not logged in."
        clearSignedInHint();
      } finally {
        setIsLoading(false);
      }
    })();
  }, [loadSession]);

  const login = useCallback(async (email: string, password: string): Promise<LoginResult> => {
    const result = await apiFetch<{ requires2FA: boolean; loginToken?: string; accessToken?: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    if (result.requires2FA && result.loginToken) {
      return { requires2FA: true, loginToken: result.loginToken };
    }
    if (result.accessToken) {
      markActive(true);
      const me = await loadSession(result.accessToken);
      return { requires2FA: false, roles: me.roles, staffSetupRequired: me.staffSetupRequired };
    }
    return { requires2FA: false };
  }, [loadSession]);

  const verifyTwoFactor = useCallback(async (loginToken: string, code: string) => {
    const result = await apiFetch<{ accessToken: string }>('/auth/2fa/verify', {
      method: 'POST',
      body: JSON.stringify({ loginToken, code }),
    });
    markActive(true);
    const me = await loadSession(result.accessToken);
    return me.roles;
  }, [loadSession]);

  // Picks up changed access (e.g. right after setting up two-step sign-in).
  const reloadSession = useCallback(async () => {
    try {
      const { accessToken: token } = await apiFetch<{ accessToken: string }>('/auth/refresh', { method: 'POST' });
      return await loadSession(token);
    } catch {
      return null;
    }
  }, [loadSession]);

  const refreshProfile = useCallback(async () => {
    if (!accessToken) return;
    const myProfile = await authedFetch<SessionProfile>('/people/me', accessToken);
    setProfile(myProfile);
  }, [accessToken]);

  const logout = useCallback(async (opts?: { to?: string }) => {
    try {
      if (accessToken) {
        await apiFetch('/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } });
      }
    } catch {
      // Best-effort — clear local state regardless of whether the server
      // call succeeded, since the user's intent is unambiguous either way.
    }
    markActive(false);
    // A sign-out with a message (e.g. idle): load the page afresh so nothing
    // else redirects first and drops the message.
    if (opts?.to) {
      window.location.replace(opts.to);
      return;
    }
    setPerson(null);
    setProfile(null);
    setAccessToken(null);
    clearSignedInHint();
    router.push(opts?.to || '/login');
  }, [accessToken, router]);

  return (
    <AuthContext.Provider value={{ person, profile, accessToken, isLoading, login, verifyTwoFactor, logout, refreshProfile, reloadSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

export { ApiError };
