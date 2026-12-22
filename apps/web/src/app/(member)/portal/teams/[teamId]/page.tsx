'use client';

import Link from 'next/link';
import { Container } from '@/components/ui';
import { GroupDetail } from '@/components/teams/GroupDetail';
import { usePortalApi } from '@/hooks/usePortalApi';

export default function TeamDetailPage({ params }: { params: { teamId: string } }) {
  const { portalFetch } = usePortalApi();
  return (
    <Container className="flex flex-col gap-4 py-8">
      <Link href="/portal/teams" className="text-sm text-ink-soft underline">← My fellowship &amp; departments</Link>
      <GroupDetail id={params.teamId} send={portalFetch} />
    </Container>
  );
}
