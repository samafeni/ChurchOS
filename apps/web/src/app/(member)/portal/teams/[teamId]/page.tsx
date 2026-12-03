'use client';

import { useEffect, useState } from 'react';
import { Container, Card, CardBody, Avatar, Badge, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

interface PersonRef {
  id: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
}

interface TeamDetail {
  id: string;
  name: string;
  isHod: boolean;
  handoverUntil: string | null;
  hod: PersonRef | null;
  members: PersonRef[];
}

export default function TeamDetailPage({ params }: { params: { teamId: string } }) {
  const { portalFetch } = usePortalApi();
  const [team, setTeam] = useState<TeamDetail | null>(null);

  useEffect(() => {
    portalFetch<TeamDetail>(`/ministry-teams/${params.teamId}`).then(setTeam);
  }, [portalFetch, params.teamId]);

  if (!team) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading team" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center gap-3">
        <h1 className="font-display text-2xl font-semibold text-ink">{team.name}</h1>
        {team.isHod && <Badge tone="gold">You&apos;re the HOD</Badge>}
        {team.handoverUntil && (
          <Badge tone="gold">
            Handover: view-only until {new Date(team.handoverUntil).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}
          </Badge>
        )}
      </div>

      {team.hod && (
        <Card>
          <CardBody className="flex items-center gap-3">
            <Avatar firstName={team.hod.firstName} lastName={team.hod.lastName} photoUrl={team.hod.photoUrl} />
            <div>
              <p className="text-sm text-ink-soft">Head of Department</p>
              <p className="font-medium text-ink">
                {team.hod.firstName} {team.hod.lastName}
              </p>
            </div>
          </CardBody>
        </Card>
      )}

      <div>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Members ({team.members.length})</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {team.members.map((member) => (
            <Card key={member.id}>
              <CardBody className="flex items-center gap-3">
                <Avatar firstName={member.firstName} lastName={member.lastName} photoUrl={member.photoUrl} size="sm" />
                <p className="font-medium text-ink">
                  {member.firstName} {member.lastName}
                </p>
              </CardBody>
            </Card>
          ))}
        </div>
      </div>

      {/* Worker ID Card generation (photo + volunteer number + QR, §10.5)
          needs a PDF/image renderer this bundle doesn't build — left as a
          known gap alongside the Certificates module it naturally belongs
          next to (Phase 11). */}
      <Card className="bg-navy-50">
        <CardBody>
          <p className="text-sm text-ink-soft">Worker ID card download is coming soon.</p>
        </CardBody>
      </Card>
    </Container>
  );
}
