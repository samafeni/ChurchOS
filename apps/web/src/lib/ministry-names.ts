'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { authedFetch } from '@/services/api-client';

// What the church calls its ministry groups and leaders. A Super Admin sets
// these in Admin > Settings > Ministry names; the defaults match the API's.
export const DEFAULT_MINISTRY_NAMES = {
  fellowship: 'Fellowship',
  department: 'Department',
  community: 'Community Outreach',
  minister: 'Minister in Charge',
  headFellowship: 'Head of Fellowship',
  headDepartment: 'Head of Department',
  headCommunity: 'Coordinator',
  unitLeader: 'Unit Leader',
};
export type MinistryNames = typeof DEFAULT_MINISTRY_NAMES;
export type GroupKind = 'FELLOWSHIP' | 'DEPARTMENT' | 'COMMUNITY';

let cache: MinistryNames | null = null;
const listeners = new Set<(n: MinistryNames) => void>();

/** Call after saving new names so every open page updates. */
export function publishMinistryNames(n: MinistryNames) {
  cache = n;
  listeners.forEach((l) => l(n));
}

export function useMinistryNames(): MinistryNames {
  const { accessToken } = useAuth();
  const [names, setNames] = useState<MinistryNames>(cache ?? DEFAULT_MINISTRY_NAMES);
  useEffect(() => {
    listeners.add(setNames);
    if (!cache && accessToken) {
      authedFetch<{ names: MinistryNames }>('/ministry-teams/names', accessToken)
        .then((r) => publishMinistryNames({ ...DEFAULT_MINISTRY_NAMES, ...r.names }))
        .catch(() => undefined);
    }
    return () => {
      listeners.delete(setNames);
    };
  }, [accessToken]);
  return names;
}

/** The menu name for a kind of group, e.g. "Community Outreach". */
export const kindName = (n: MinistryNames, kind: GroupKind | string) =>
  kind === 'FELLOWSHIP' ? n.fellowship : kind === 'COMMUNITY' ? n.community : n.department;

/** Where each kind is listed in the admin area. */
export const KIND_PATH: Record<GroupKind, string> = {
  FELLOWSHIP: '/admin/fellowships',
  DEPARTMENT: '/admin/departments',
  COMMUNITY: '/admin/community-outreach',
};
