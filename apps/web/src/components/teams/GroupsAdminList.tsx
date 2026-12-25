'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Container, Card, Button, Avatar, Badge, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useMinistryNames, kindName, type GroupKind } from '@/lib/ministry-names';

interface PersonRef {
  id: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
}
interface TeamRow {
  id: string;
  name: string;
  kind: GroupKind;
  autoRule: string | null;
  description: string | null;
  headLabel: string;
  hod: PersonRef | null;
  ministersInCharge: PersonRef[];
  memberCount: number;
  units: { id: string; name: string }[];
}

function GroupCard({ t }: { t: TeamRow }) {
  const names = useMinistryNames();
  return (
    <Link href={`/admin/teams/${t.id}`}>
      <Card className="flex h-full flex-col gap-3 p-4 hover:border-navy-200">
        <p className="font-display font-semibold text-ink">{t.name}</p>
        {t.description && <p className="-mt-2 text-sm text-ink-soft">{t.description}</p>}
        {t.hod ? (
          <div className="flex items-center gap-2">
            <Avatar firstName={t.hod.firstName} lastName={t.hod.lastName} photoUrl={t.hod.photoUrl} size="sm" />
            <span className="text-sm text-ink-soft">{t.hod.firstName} {t.hod.lastName} · {t.headLabel}</span>
          </div>
        ) : (
          <Badge tone="gold">No {t.headLabel.toLowerCase()} yet</Badge>
        )}
        <p className="text-sm text-ink-soft">
          {names.minister}: {t.ministersInCharge.length ? t.ministersInCharge.map((p) => `${p.firstName} ${p.lastName}`).join(', ') : 'not assigned'}
        </p>
        <p className="text-sm text-ink-soft">
          {t.memberCount} member{t.memberCount === 1 ? '' : 's'} · {t.units.length} unit{t.units.length === 1 ? '' : 's'}
        </p>
      </Card>
    </Link>
  );
}

/** The admin list of ministry groups: one kind (from the Growth menu) or all. */
export function GroupsAdminList({ kind }: { kind?: GroupKind }) {
  const names = useMinistryNames();
  const { portalFetch } = usePortalApi();
  const [teams, setTeams] = useState<TeamRow[] | null>(null);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const load = useCallback(() => portalFetch<TeamRow[]>('/ministry-teams').then(setTeams), [portalFetch]);
  useEffect(() => {
    load();
  }, [load]);

  async function sync() {
    setSyncMsg('Updating…');
    const r = await portalFetch<{ added: number; removed: number }>('/ministry-teams/fellowships/sync', { method: 'POST' });
    setSyncMsg(`Done: ${r.added} added, ${r.removed} removed.`);
    await load();
  }

  const show = (k: GroupKind) => !kind || kind === k;
  const of = (k: GroupKind) => teams?.filter((t) => t.kind === k) ?? [];
  const grid = (list: TeamRow[]) => <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((t) => <GroupCard key={t.id} t={t} />)}</div>;
  const title = kind ? kindName(names, kind) : 'Ministry Team';
  const headOf = (k: GroupKind) => (k === 'FELLOWSHIP' ? names.headFellowship : k === 'COMMUNITY' ? names.headCommunity : names.headDepartment);

  return (
    <Container className="flex flex-col gap-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">{title}</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {names.minister} → {kind ? headOf(kind) : 'Head'} → {names.unitLeader} → members. Open a group to see or change who leads it.
          </p>
        </div>
        <Link href={`/admin/teams/new${kind ? `?kind=${kind}` : ''}`}><Button>Add {kind ? kindName(names, kind).toLowerCase() : 'a group'}</Button></Link>
      </div>

      {!teams ? (
        <div className="flex justify-center py-16"><Spinner label="Loading" /></div>
      ) : (
        <>
          {show('FELLOWSHIP') && (
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {!kind && <h2 className="font-display text-lg font-semibold text-ink">{names.fellowship}</h2>}
                <div className="ml-auto flex items-center gap-3">
                  {syncMsg && <span className="text-sm text-ink-soft">{syncMsg}</span>}
                  <Button size="sm" intent="secondary" onClick={sync}>Update fellowship lists now</Button>
                </div>
              </div>
              <p className="-mt-1 text-sm text-ink-soft">
                Married men go to the men&apos;s fellowship, married women to the women&apos;s fellowship, and everyone aged 13–25 to the youth fellowship (married under-26s are in both). Widowed, divorced and separated adults go with the married fellowships. Super Admins can change each rule in the fellowship&apos;s settings. Lists update every hour.
              </p>
              <MissingDetails send={portalFetch} />
              {of('FELLOWSHIP').length === 0 ? <EmptyState title="No fellowships yet" description="They appear after the next update." /> : grid(of('FELLOWSHIP'))}
            </section>
          )}

          {show('DEPARTMENT') && (
            <section className="flex flex-col gap-3">
              {!kind && <h2 className="font-display text-lg font-semibold text-ink">{names.department}</h2>}
              {of('DEPARTMENT').length === 0 ? <EmptyState title="Nothing here yet" description={`Add one to start assigning members and a ${names.headDepartment.toLowerCase()}.`} /> : grid(of('DEPARTMENT'))}
            </section>
          )}

          {show('COMMUNITY') && (
            <section className="flex flex-col gap-3">
              {!kind && <h2 className="font-display text-lg font-semibold text-ink">{names.community}</h2>}
              <p className="-mt-1 text-sm text-ink-soft">Outreach and community groups. Members are added by the group&apos;s leaders; nobody is placed automatically.</p>
              {of('COMMUNITY').length === 0 ? <EmptyState title="Nothing here yet" description={`Add one, or move a department here from its group settings.`} /> : grid(of('COMMUNITY'))}
            </section>
          )}
        </>
      )}
    </Container>
  );
}

interface Missing { id: string; firstName: string; lastName: string; memberNumber: string | null; gender: string; maritalStatus: string | null }

// Super Admins: people the fellowship rules can't place until these are filled in.
function MissingDetails({ send }: { send: <T>(path: string, init?: RequestInit) => Promise<T> }) {
  const [rows, setRows] = useState<Missing[] | null>(null);
  const load = useCallback(() => send<Missing[]>('/ministry-teams/fellowships/missing').then(setRows).catch(() => setRows(null)), [send]);
  useEffect(() => {
    load();
  }, [load]);
  if (!rows || rows.length === 0) return null;
  async function fix(id: string, body: { gender?: string; maritalStatus?: string }) {
    await send(`/ministry-teams/fellowships/people/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    await load();
  }
  const cls = 'h-9 rounded-md border border-ink/15 bg-white px-2 text-sm';
  return (
    <Card className="border-gold-300 p-4">
      <p className="font-medium text-ink">{rows.length} {rows.length === 1 ? 'person needs' : 'people need'} male/female or marital status</p>
      <p className="mb-3 text-sm text-ink-soft">They can&apos;t be placed in a fellowship until these are set. Choosing here saves straight away.</p>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-2">
            <Link href={`/admin/people/${r.id}`} className="text-[15px] text-ink underline">
              {r.firstName} {r.lastName}{r.memberNumber ? ` · ${r.memberNumber}` : ''}
            </Link>
            <div className="flex gap-2">
              <select aria-label={`Male or female for ${r.firstName}`} className={cls} value={r.gender === 'NOT_SPECIFIED' ? '' : r.gender} onChange={(e) => e.target.value && fix(r.id, { gender: e.target.value })}>
                <option value="">Male / female…</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
              </select>
              <select aria-label={`Marital status for ${r.firstName}`} className={cls} value={r.maritalStatus ?? ''} onChange={(e) => e.target.value && fix(r.id, { maritalStatus: e.target.value })}>
                <option value="">Marital status…</option>
                {[['SINGLE', 'Single'], ['MARRIED', 'Married'], ['WIDOWED', 'Widowed'], ['DIVORCED', 'Divorced'], ['SEPARATED', 'Separated']].map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
