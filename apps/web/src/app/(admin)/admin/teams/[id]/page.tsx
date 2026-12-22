'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Container } from '@/components/ui';
import { GroupDetail } from '@/components/teams/GroupDetail';
import { usePortalApi } from '@/hooks/usePortalApi';

export default function AdminTeamDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { portalFetch } = usePortalApi();
  return (
    <Container className="flex flex-col gap-4 py-8">
      <Link href="/admin/teams" className="text-sm text-ink-soft underline">← Fellowships &amp; departments</Link>
      <GroupDetail id={id} send={portalFetch} />
    </Container>
  );
}
