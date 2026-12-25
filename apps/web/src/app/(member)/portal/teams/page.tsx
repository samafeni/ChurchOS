'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users } from 'lucide-react';
import { Container, Card, CardBody, Badge, EmptyState, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useMinistryNames } from '@/lib/ministry-names';

interface TeamSummary {
  id: string;
  name: string;
  kind: 'DEPARTMENT' | 'FELLOWSHIP' | 'COMMUNITY';
  headLabel: string;
  isHod: boolean;
  isUnitLeader: boolean;
  isOverseer?: boolean;
  myUnit: string | null;
  memberCount: number;
  hod: { firstName: string; lastName: string } | null;
}

function Section({ title, teams }: { title: string; teams: TeamSummary[] }) {
  const names = useMinistryNames();
  if (!teams.length) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {teams.map((t) => (
          <Link key={t.id} href={`/portal/teams/${t.id}`}>
            <Card className="h-full transition-shadow hover:shadow-md">
              <CardBody className="flex flex-col gap-2">
                <p className="font-display text-lg font-semibold text-ink">{t.name}</p>
                <p className="text-sm text-ink-soft">
                  {t.memberCount} members{t.hod ? ` · ${t.headLabel}: ${t.hod.firstName} ${t.hod.lastName}` : ''}
                </p>
                <div className="flex flex-wrap gap-2">
                  {t.isOverseer && <Badge tone="gold">{names.minister}</Badge>}
                  {t.isHod && <Badge tone="gold">{t.headLabel}</Badge>}
                  {t.isUnitLeader && t.myUnit && <Badge tone="green">{t.myUnit} leader</Badge>}
                  {!t.isUnitLeader && t.myUnit && <Badge>{t.myUnit}</Badge>}
                </div>
              </CardBody>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function MyTeamsPage() {
  const names = useMinistryNames();
  const { portalFetch } = usePortalApi();
  const [teams, setTeams] = useState<TeamSummary[] | null>(null);

  useEffect(() => {
    portalFetch<TeamSummary[]>('/ministry-teams').then(setTeams);
  }, [portalFetch]);

  if (!teams) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-8 py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">My fellowship &amp; departments</h1>
      {teams.length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8 text-ink-faint" />}
          title="Not in a fellowship or department yet"
          description="Fellowships are filled from your gender and date of birth, so check your profile is complete. Departments are joined through your HOD or the church office."
        />
      ) : (
        <>
          <Section title={`I'm ${names.minister} of`} teams={teams.filter((t) => t.isOverseer)} />
          <Section title={names.fellowship} teams={teams.filter((t) => !t.isOverseer && t.kind === 'FELLOWSHIP')} />
          <Section title={names.department} teams={teams.filter((t) => !t.isOverseer && t.kind === 'DEPARTMENT')} />
          <Section title={names.community} teams={teams.filter((t) => !t.isOverseer && t.kind === 'COMMUNITY')} />
        </>
      )}
    </Container>
  );
}
