// What the church calls its ministry groups and leaders. A Super Admin can
// rename any of these in Admin > Settings > Ministry names; the defaults
// below are used until they do.
export const DEFAULT_MINISTRY_NAMES = {
  fellowship: 'Fellowship',
  department: 'Department',
  community: 'Community Outreach',
  minister: 'Minister in Charge',
  headFellowship: 'Head of Fellowship',
  headDepartment: 'Head of Department',
  headCommunity: 'Coordinator',
  unitLeader: 'Unit Leader',
} as const;

export type MinistryNames = { -readonly [K in keyof typeof DEFAULT_MINISTRY_NAMES]: string };
export const MINISTRY_NAME_KEYS = Object.keys(DEFAULT_MINISTRY_NAMES) as (keyof MinistryNames)[];

/** Saved names over the defaults; anything blank or odd falls back. */
export function mergeNames(saved: unknown): MinistryNames {
  const out: MinistryNames = { ...DEFAULT_MINISTRY_NAMES };
  if (saved && typeof saved === 'object') {
    for (const k of MINISTRY_NAME_KEYS) {
      const v = (saved as Record<string, unknown>)[k];
      if (typeof v === 'string' && v.trim()) out[k] = v.trim().slice(0, 40);
    }
  }
  return out;
}

// The names in use, shared by the service (refreshed from the database).
let current: MinistryNames = { ...DEFAULT_MINISTRY_NAMES };
export const ministryNames = () => current;
export const setMinistryNames = (n: MinistryNames) => {
  current = n;
};
