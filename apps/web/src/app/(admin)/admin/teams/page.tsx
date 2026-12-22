'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Container, Card, Button, Avatar, Badge, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

interface PersonRef {
  id: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
}
interface TeamRow {
  id: string;
  name: string;
  kind: 'DEPARTMENT' | 'FELLOWSHIP';
  autoRule: string | null;
  description: string | null;
  headLabel: string;
  hod: PersonRef | null;
  ministersInCharge: PersonRef[];
  memberCount: number;
  units: { id: string; name: string }[];
}

function GroupCard({ t }: { t: TeamRow }) {
  return (
    <Link href={`/admin/teams/${t.id}`}>
      <Card className="flex h-full flex-col gap-3 p-4 hover:border-navy-200">
        <p className="font-display font-semibold text-ink">{t.name}</p>
        {t.description && <p className="-mt-2 text-sm text-ink-soft">{t.description}</p>}
        {t.hod ? (
          <div className="flex items-center gap-2">
            <Avatar firstName={t.hod.firstName} lastName={t.hod.lastName} photoUrl={t.hod.photoUrl} size="sm" />
            <span className="text-sm text-ink-soft">{t.hod.firstName} {t.hod.lastName} · {t.kind === 'FELLOWSHIP' ? 'Head' : 'HOD'}</span>
          </div>
        ) : (
          <Badge tone="gold">No {t.headLabel.toLowerCase()} yet</Badge>
        )}
        <p className="text-sm text-ink-soft">
          Minister in Charge: {t.ministersInCharge.length ? t.ministersInCharge.map((p) => `${p.firstName} ${p.lastName}`).join(', ') : 'not assigned'}
        </p>
        <p className="text-sm text-ink-soft">
          {t.memberCount} member{t.memberCount === 1 ? '' : 's'} · {t.units.length} unit{t.units.length === 1 ? '' : 's'}
        </p>
      </Card>
    </Link>
  );
}

export default function AdminTeamsPage() {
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

  const fellowships = teams?.filter((t) => t.kind === 'FELLOWSHIP') ?? [];
  const departments = teams?.filter((t) => t.kind === 'DEPARTMENT') ?? [];

  return (
    <Container className="flex flex-col gap-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Fellowships &amp; departments</h1>
          <p className="mt-1 text-sm text-ink-soft">Minister in Charge → Head of Fellowship / HOD → unit leaders → members. Open a group to assign its Minister in Charge.</p>
        </div>
        <Link href="/admin/teams/new"><Button>Add department or fellowship</Button></Link>
      </div>

      {!teams ? (
        <div className="flex justify-center py-16"><Spinner label="Loading" /></div>
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-ink">Fellowships</h2>
              <div className="flex items-center gap-3">
                {syncMsg && <span className="text-sm text-ink-soft">{syncMsg}</span>}
                <Button size="sm" intent="secondary" onClick={sync}>Update fellowship lists now</Button>
              </div>
            </div>
            <p className="-mt-1 text-sm text-ink-soft">
              Men 18+ go to Redeemer Men&apos;s, women 18+ to Good Women, and ages 13–25 to Youth, from each person&apos;s gender and date of birth. Lists update every day.
            </p>
            {fellowships.length === 0 ? (
              <EmptyState title="No fellowships yet" description="They appear after the next update." />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{fellowships.map((t) => <GroupCard key={t.id} t={t} />)}</div>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="font-display text-lg font-semibold text-ink">Departments</h2>
            {departments.length === 0 ? (
              <EmptyState title="No departments yet" description="Add a department to start assigning members and a head of department." />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{departments.map((t) => <GroupCard key={t.id} t={t} />)}</div>
            )}
          </section>
        </>
      )}
    </Container>
  );
}
