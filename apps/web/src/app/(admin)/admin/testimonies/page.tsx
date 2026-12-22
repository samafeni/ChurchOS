'use client';

import { useCallback, useEffect, useState } from 'react';
import { Container, Card, Select, Button, Badge, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatDate } from '@/lib/format';
import { church } from '@churchos/church-config';

type TestimonyStatus = 'PENDING' | 'APPROVED' | 'FEATURED' | 'REJECTED' | 'RESUBMISSION_REQUESTED';

interface TestimonyRow {
  id: string;
  type: 'WRITTEN' | 'VIDEO' | 'LIVE';
  content: string | null;
  videoUrl: string | null;
  videoBlobName: string | null;
  liveSunday: string | null;
  isAnonymous: boolean;
  submitterName: string | null;
  submitterEmail: string | null;
  submitterPhone: string | null;
  isUnder18: boolean;
  guardianConsent: boolean;
  status: TestimonyStatus;
  isFeatured: boolean;
  createdAt: string;
  person: { id: string; firstName: string; lastName: string; email: string | null; phone: string | null } | null;
}

const TYPE_LABEL = { LIVE: 'Share live in church', WRITTEN: 'Written', VIDEO: 'Video' } as const;
const dmy = (d: string) => d.slice(0, 10).split('-').reverse().join('/');

// Plays a recorded video through a short-lived private link.
function RecordedVideo({ id }: { id: string }) {
  const { portalFetch } = usePortalApi();
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState(false);
  if (src) return <video src={src} controls playsInline className="aspect-video w-full max-w-xl rounded-xl bg-black" />;
  return (
    <div>
      <Button
        size="sm"
        intent="secondary"
        onClick={() =>
          portalFetch<{ url: string }>(`/testimonies/${id}/video`)
            .then((v) => setSrc(v.url))
            .catch(() => setError(true))
        }
      >
        Watch video
      </Button>
      {error && <p className="mt-1 text-sm text-red-700">The video could not be opened.</p>}
    </div>
  );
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
                    {testimony.person ? `${testimony.person.firstName} ${testimony.person.lastName}` : testimony.submitterName ?? 'Not given'}
                    {testimony.isAnonymous && <span className="ml-2 text-sm font-normal text-ink-soft">(asked to be anonymous)</span>}
                  </p>
                  <p className="text-sm text-ink-soft">
                    {TYPE_LABEL[testimony.type]}
                    {testimony.type === 'LIVE' && testimony.liveSunday && <strong className="text-ink"> · Sunday {dmy(testimony.liveSunday)}</strong>} · sent {formatDate(testimony.createdAt)}
                  </p>
                  {(testimony.submitterPhone || testimony.submitterEmail || testimony.person?.phone || testimony.person?.email) && (
                    <p className="text-sm text-ink-soft">
                      {[testimony.submitterPhone ?? testimony.person?.phone, testimony.submitterEmail ?? testimony.person?.email].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  {testimony.isUnder18 && (
                    <p className="text-sm font-semibold text-amber-800">Under 18 · parent or guardian agreed: {testimony.guardianConsent ? 'yes' : 'no'}</p>
                  )}
                </div>
                <Badge tone={STATUS_TONE[testimony.status]}>{testimony.status.replace(/_/g, ' ')}</Badge>
              </div>
              {testimony.content && <p className="text-sm text-ink">{testimony.content}</p>}
              {testimony.videoUrl && <p className="text-sm text-ink-soft">Video: {testimony.videoUrl}</p>}
              {testimony.videoBlobName && <RecordedVideo id={testimony.id} />}
              <div className="flex flex-wrap gap-2 border-t border-ink/10 pt-3">
                <Button size="sm" onClick={() => act(testimony.id, 'approve')} disabled={testimony.status === 'APPROVED'}>
                  {testimony.type === 'LIVE' ? 'Confirm Sunday' : 'Approve'}
                </Button>
                {testimony.type === 'WRITTEN' && (
                  <Button size="sm" intent="accent" onClick={() => act(testimony.id, 'feature')} disabled={testimony.status === 'FEATURED'}>
                    Feature on website
                  </Button>
                )}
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
