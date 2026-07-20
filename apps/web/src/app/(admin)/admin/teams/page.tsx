'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Container, Card, Button, Avatar, Badge, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

interface TeamMember {
  id: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
}

interface TeamRow {
  id: string;
  name: string;
  hod: TeamMember | null;
  members: TeamMember[];
}

export default function AdminTeamsPage() {
  const { portalFetch } = usePortalApi();
  const [teams, setTeams] = useState<TeamRow[] | null>(null);

  useEffect(() => {
    portalFetch<TeamRow[]>('/ministry-teams').then(setTeams);
  }, [portalFetch]);

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">Ministry Teams</h1>
        <Link href="/admin/teams/new">
          <Button>Add Team</Button>
        </Link>
      </div>

      {!teams ? (
        <div className="flex justify-center py-16">
          <Spinner label="Loading teams" />
        </div>
      ) : teams.length === 0 ? (
        <EmptyState title="No ministry teams yet" description="Add a team to start assigning members and a head of department." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => (
            <Link key={team.id} href={`/admin/teams/${team.id}`}>
              <Card className="flex flex-col gap-3 p-4 hover:border-navy-200">
                <p className="font-display font-semibold text-ink">{team.name}</p>
                {team.hod ? (
                  <div className="flex items-center gap-2">
                    <Avatar firstName={team.hod.firstName} lastName={team.hod.lastName} photoUrl={team.hod.photoUrl} size="sm" />
                    <span className="text-sm text-ink-soft">{team.hod.firstName} {team.hod.lastName} · HOD</span>
                  </div>
                ) : (
                  <Badge tone="gold">No HOD assigned</Badge>
                )}
                <p className="text-sm text-ink-soft">{team.members.length} member{team.members.length === 1 ? '' : 's'}</p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </Container>
  );
}
