'use client';

import { useCallback, useEffect, useState } from 'react';
import { Container, Card, Select, Button, Badge, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatDate } from '@/lib/format';
import { church } from '@churchos/church-config';

type TestimonyStatus = 'PENDING' | 'APPROVED' | 'FEATURED' | 'REJECTED' | 'RESUBMISSION_REQUESTED';

interface TestimonyRow {
  id: string;
  type: 'WRITTEN' | 'VIDEO';
  content: string | null;
  videoUrl: string | null;
  isAnonymous: boolean;
  status: TestimonyStatus;
  isFeatured: boolean;
  createdAt: string;
  person: { id: string; firstName: string; lastName: string } | null;
}

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'FEATURED', label: 'Featured' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'RESUBMISSION_REQUESTED', label: 'Resubmission Requested' },
];

const STATUS_TONE: Record<TestimonyStatus, 'neutral' | 'green' | 'gold' | 'red'> = {
  PENDING: 'neutral',
  APPROVED: 'green',
  FEATURED: 'gold',
  REJECTED: 'red',
  RESUBMISSION_REQUESTED: 'red',
};

export default function AdminTestimoniesPage() {
  const { portalFetch } = usePortalApi();
  const [testimonies, setTestimonies] = useState<TestimonyRow[] | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = statusFilter ? `?status=${statusFilter}` : '';
    const data = await portalFetch<TestimonyRow[]>(`/testimonies/admin${params}`);
    setTestimonies(data);
  }, [portalFetch, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(id: string, action: 'approve' | 'feature' | 'reject' | 'request-resubmission') {
    setError(null);
    try {
      await portalFetch(`/testimonies/${id}/${action}`, { method: 'POST' });
      await load();
    } catch {
      setError(action === 'feature' ? 'Feature cap (6) reached — un-feature one first.' : 'That action failed.');
    }
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">Testimonies</h1>
        <div className="w-56">
          <Select label="Status" options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} />
        </div>
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}

      {!testimonies ? (
        <div className="flex justify-center py-16">
          <Spinner label="Loading testimonies" />
        </div>
      ) : testimonies.length === 0 ? (
        <EmptyState title="No testimonies" description="Nothing matches this filter right now." />
      ) : (
        <div className="flex flex-col gap-3">
          {testimonies.map((testimony) => (
            <Card key={testimony.id} className="flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-ink">
                    {testimony.isAnonymous || !testimony.person
                      ? `A member of ${church.name}`
                      : `${testimony.person.firstName} ${testimony.person.lastName}`}
                  </p>
                  <p className="text-sm text-ink-soft">{testimony.type} · {formatDate(testimony.createdAt)}</p>
                </div>
                <Badge tone={STATUS_TONE[testimony.status]}>{testimony.status.replace(/_/g, ' ')}</Badge>
              </div>
              {testimony.content && <p className="text-sm text-ink">{testimony.content}</p>}
              {testimony.videoUrl && <p className="text-sm text-ink-soft">Video: {testimony.videoUrl}</p>}
              <div className="flex gap-2 border-t border-ink/10 pt-3">
                <Button size="sm" onClick={() => act(testimony.id, 'approve')} disabled={testimony.status === 'APPROVED'}>
                  Approve
                </Button>
                <Button size="sm" intent="accent" onClick={() => act(testimony.id, 'feature')} disabled={testimony.status === 'FEATURED'}>
                  Feature
                </Button>
                <Button size="sm" intent="secondary" onClick={() => act(testimony.id, 'request-resubmission')}>
                  Request Resubmission
                </Button>
                <Button size="sm" intent="danger" onClick={() => act(testimony.id, 'reject')} disabled={testimony.status === 'REJECTED'}>
                  Reject
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </Container>
  );
}
