'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Card, CardHeader, CardBody, Input, Button } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/lib/auth-context';
import { DEFAULT_MINISTRY_NAMES, publishMinistryNames, type MinistryNames } from '@/lib/ministry-names';

// Super Admins: what the church calls its ministry groups and leaders. Used
// in the Growth menu, on every group page and in group messages.
const FIELDS: [keyof MinistryNames, string][] = [
  ['department', 'Menu: departments'],
  ['fellowship', 'Menu: fellowships'],
  ['community', 'Menu: community outreach'],
  ['minister', 'Top level (oversees a group)'],
  ['headDepartment', 'Head of a department'],
  ['headFellowship', 'Head of a fellowship'],
  ['headCommunity', 'Head of a community outreach group'],
  ['unitLeader', 'Leader of a unit'],
];

export function MinistryNamesCard() {
  const { portalFetch } = usePortalApi();
  const [names, setNames] = useState<MinistryNames | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    portalFetch<{ names: MinistryNames }>('/ministry-teams/names').then((r) => setNames({ ...DEFAULT_MINISTRY_NAMES, ...r.names })).catch(() => setNames({ ...DEFAULT_MINISTRY_NAMES }));
  }, [portalFetch]);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = Object.fromEntries(FIELDS.map(([k]) => [k, String(f.get(k) ?? '')]));
    try {
      const r = await portalFetch<{ names: MinistryNames }>('/ministry-teams/names', { method: 'PATCH', body: JSON.stringify(body) });
      const n = { ...DEFAULT_MINISTRY_NAMES, ...r.names };
      setNames(n);
      publishMinistryNames(n);
      setMsg('Saved. The new names are used straight away.');
    } catch (err) {
      setMsg(err instanceof ApiError && err.detail ? err.detail : 'Not saved. Please try again.');
    }
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="font-display text-lg font-semibold text-ink">Ministry names</h2>
        <p className="text-sm text-ink-soft">What the church calls its groups and leaders. Leave a box empty to go back to the usual name. Each group can still give its head its own title in that group&apos;s settings.</p>
      </CardHeader>
      <CardBody>
        {!names ? (
          <p className="text-sm text-ink-soft">Loading…</p>
        ) : (
          <form onSubmit={save} className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {FIELDS.map(([k, label]) => (
                <Input key={k} name={k} label={label} defaultValue={names[k]} placeholder={DEFAULT_MINISTRY_NAMES[k]} maxLength={40} />
              ))}
            </div>
            <div className="flex items-center gap-3">
              <Button type="submit">Save names</Button>
              {msg && <span className="text-sm text-ink-soft" role="status">{msg}</span>}
            </div>
          </form>
        )}
      </CardBody>
    </Card>
  );
}
