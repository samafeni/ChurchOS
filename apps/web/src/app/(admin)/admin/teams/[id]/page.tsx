'use client';

import { useParams } from 'next/navigation';
import { Container } from '@/components/ui';
import { GroupDetail } from '@/components/teams/GroupDetail';
import { usePortalApi } from '@/hooks/usePortalApi';

export default function AdminTeamDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { portalFetch } = usePortalApi();
  return (
    <Container className="flex flex-col gap-4 py-8">
      {/* The back link (to this group's Growth page) is shown by GroupDetail once it knows the kind. */}
      <GroupDetail id={id} send={portalFetch} adminBack />
    </Container>
  );
}
