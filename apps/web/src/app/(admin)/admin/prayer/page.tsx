'use client';

import { useCallback, useEffect, useState } from 'react';
import { Container, Card, Select, Button, Badge, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatDate } from '@/lib/format';

type PrayerStatus = 'RECEIVED' | 'PRAYING' | 'ANSWERED' | 'CLOSED';

interface PrayerRequestRow {
  id: string;
  category: string;
  request: string;
  isUrgent: boolean;
  shareAnonymously: boolean;
  status: PrayerStatus;
  isStillStanding: boolean;
  sharedToPrayerTeamAt: string | null;
  requesterUpdate: string | null;
  requesterUpdatedAt: string | null;
  checkInCount: number;
  testimonyPromptCount: number;
  guestName: string | null;
  guestEmail: string | null;
  createdAt: string;
  person: { id: string; firstName: string; lastName: string } | null;
}

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'RECEIVED', label: 'Received' },
  { value: 'PRAYING', label: 'Praying' },
  { value: 'ANSWERED', label: 'Answered' },
  { value: 'CLOSED', label: 'Closed' },
];

const STATUS_OPTIONS = STATUS_FILTER_OPTIONS.slice(1);

export default function AdminPrayerPage() {
  const { portalFetch } = usePortalApi();
  const [requests, setRequests] = useState<PrayerRequestRow[] | null>(null);
  const [statusFilter, setStatusFilter] = useState('');

  const load = useCallback(async () => {
    const params = statusFilter ? `?status=${statusFilter}` : '';
    const data = await portalFetch<PrayerRequestRow[]>(`/prayer/requests${params}`);
    setRequests(data);
  }, [portalFetch, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function updateStatus(id: string, status: PrayerStatus) {
    await portalFetch(`/prayer/requests/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    await load();
  }

  async function shareToTeam(id: string) {
    await portalFetch(`/prayer/requests/${id}/share-to-team`, { method: 'POST' });
    await load();
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">Prayer Requests</h1>
        <div className="w-56">
          <Select label="Status" options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} />
        </div>
      </div>

      {!requests ? (
        <div className="flex justify-center py-16">
          <Spinner label="Loading prayer requests" />
        </div>
      ) : requests.length === 0 ? (
        <EmptyState title="No prayer requests" description="Nothing matches this filter right now." />
      ) : (
        <div className="flex flex-col gap-3">
          {requests.map((request) => (
            <Card key={request.id} className="flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-ink">
                      {request.person ? `${request.person.firstName} ${request.person.lastName}` : request.guestName ?? 'Anonymous'}
                    </p>
                    {request.isUrgent && <Badge tone="red">Urgent</Badge>}
                    {request.isStillStanding && <Badge tone="gold">Still Standing</Badge>}
                  </div>
                  <p className="text-sm text-ink-soft">{request.category} · {formatDate(request.createdAt)}</p>
                </div>
                <Badge tone={request.status === 'RECEIVED' ? 'gold' : request.status === 'PRAYING' ? 'green' : 'neutral'}>
                  {request.status === 'RECEIVED' ? 'New' : request.status === 'PRAYING' ? 'Praying' : request.status === 'ANSWERED' ? 'Answered' : 'Closed'}
                </Badge>
              </div>
              <p className="text-sm text-ink">{request.request}</p>
              {request.requesterUpdate && (
                <p className="rounded-lg bg-ivory px-3 py-2 text-sm text-ink">
                  <span className="font-semibold">Their update{request.requesterUpdatedAt ? ` (${formatDate(request.requesterUpdatedAt)})` : ''}:</span> {request.requesterUpdate}
                </p>
              )}
              {(request.checkInCount > 0 || request.testimonyPromptCount > 0) && (
                <p className="text-xs text-ink-soft">
                  {request.checkInCount > 0 && `${request.checkInCount} check-in${request.checkInCount > 1 ? 's' : ''} sent`}
                  {request.checkInCount > 0 && request.testimonyPromptCount > 0 && ' · '}
                  {request.testimonyPromptCount > 0 && `${request.testimonyPromptCount} testimony invitation${request.testimonyPromptCount > 1 ? 's' : ''} sent`}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 border-t border-ink/10 pt-3">
                {request.status === 'RECEIVED' && (
                  <Button size="sm" onClick={() => updateStatus(request.id, 'PRAYING')}>
                    🙏 I&apos;m praying
                  </Button>
                )}
                <select
                  key={request.status}
                  defaultValue={request.status}
                  onChange={(e) => updateStatus(request.id, e.target.value as PrayerStatus)}
                  className="h-9 rounded-md border border-ink/15 bg-white px-2 text-sm"
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
                <Button
                  intent="secondary"
                  size="sm"
                  onClick={() => shareToTeam(request.id)}
                  disabled={!!request.sharedToPrayerTeamAt}
                >
                  {request.sharedToPrayerTeamAt ? 'Shared with team' : 'Share with Prayer Team'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </Container>
  );
}
