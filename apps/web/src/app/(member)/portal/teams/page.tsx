'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users } from 'lucide-react';
import { Container, Card, CardBody, Badge, EmptyState, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

interface TeamSummary {
  id: string;
  name: string;
  isHod: boolean;
  members: { id: string }[];
}

export default function MyTeamsPage() {
  const { portalFetch } = usePortalApi();
  const [teams, setTeams] = useState<TeamSummary[] | null>(null);

  useEffect(() => {
    portalFetch<TeamSummary[]>('/ministry-teams').then(setTeams);
  }, [portalFetch]);

  if (!teams) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading teams" />
      </Container>
    );
  }

  return (
    <Container className="py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">My Ministry Teams</h1>

      {teams.length === 0 ? (
        <div className="mt-6">
          <EmptyState icon={<Users className="h-8 w-8 text-ink-faint" />} title="Not on a team yet" description="Ministry team placements come from your HOD or an admin." />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => (
            <Link key={team.id} href={`/portal/teams/${team.id}`}>
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardBody className="flex flex-col gap-2">
                  <p className="font-display text-lg font-semibold text-ink">{team.name}</p>
                  <p className="text-sm text-ink-soft">{team.members.length} members</p>
                  {team.isHod && <Badge tone="gold">HOD</Badge>}
                </CardBody>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </Container>
  );
}
