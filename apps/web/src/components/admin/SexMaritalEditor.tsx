'use client';

import { useState } from 'react';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useAuth } from '@/lib/auth-context';

export const GENDER_OPTIONS = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
];

export const MARITAL_OPTIONS = [
  { value: 'SINGLE', label: 'Single' },
  { value: 'MARRIED', label: 'Married' },
  { value: 'WIDOWED', label: 'Widowed' },
  { value: 'DIVORCED', label: 'Divorced' },
  { value: 'SEPARATED', label: 'Separated' },
];

// Quick gender + marital status picker for admin lists (Super Admin only;
// everyone else sees the values read-only) (families, all
// people). Saves on change; fellowship lists pick it up on the next hourly
// sync. A missing value shows amber so gaps stand out.
export function SexMaritalEditor({
  personId,
  gender,
  maritalStatus,
}: {
  personId: string;
  gender?: string | null;
  maritalStatus?: string | null;
}) {
  const { portalFetch } = usePortalApi();
  const { person } = useAuth();
  const superAdmin = !!person?.roles?.includes('SUPER_ADMIN');
  const [g, setG] = useState(gender && gender !== 'NOT_SPECIFIED' ? gender : '');
  const [m, setM] = useState(maritalStatus ?? '');
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  async function save(patch: { gender?: string; maritalStatus?: string }) {
    setState('saving');
    try {
      await portalFetch(`/people/${personId}`, { method: 'PATCH', body: JSON.stringify(patch) });
      setState('saved');
    } catch {
      setState('error');
    }
  }

  // Only a Super Admin can set or change these (church decision 22/12/2026).
  if (!superAdmin) {
    const label = (opts: { value: string; label: string }[], v: string) => opts.find((o) => o.value === v)?.label;
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5 text-[13px]">
        {g ? <span className="text-ink">{label(GENDER_OPTIONS, g)}</span> : <span className="rounded bg-amber-50 px-1.5 text-amber-800">Gender not set</span>}
        <span className="text-ink-faint">·</span>
        {m ? <span className="text-ink">{label(MARITAL_OPTIONS, m)}</span> : <span className="rounded bg-amber-50 px-1.5 text-amber-800">Marital status not set</span>}
      </span>
    );
  }

  const cls = (empty: boolean) =>
    `h-8 rounded-md border bg-white px-2 text-[13px] ${empty ? 'border-amber-400 text-amber-800' : 'border-ink/15 text-ink'}`;

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
      <select
        aria-label="Gender"
        value={g}
        onChange={(e) => {
          setG(e.target.value);
          if (e.target.value) save({ gender: e.target.value });
        }}
        className={cls(!g)}
      >
        <option value="">Gender?</option>
        {GENDER_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <select
        aria-label="Marital status"
        value={m}
        onChange={(e) => {
          setM(e.target.value);
          if (e.target.value) save({ maritalStatus: e.target.value });
        }}
        className={cls(!m)}
      >
        <option value="">Marital status?</option>
        {MARITAL_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {state === 'saving' && <span className="text-xs text-ink-faint">Saving…</span>}
      {state === 'saved' && <span className="text-xs text-green-700">Saved</span>}
      {state === 'error' && <span className="text-xs text-red-700">Not saved</span>}
    </span>
  );
}
