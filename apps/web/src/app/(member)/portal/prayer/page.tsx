'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { HandHeart } from 'lucide-react';
import { Container, Card, CardBody, Badge, Input, Select, Textarea, Button, EmptyState, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useAuth } from '@/lib/auth-context';
import { PrayerUpdate } from '@/components/portal/PrayerUpdate';

interface PrayerRequestItem {
  id: string;
  category: string;
  request: string;
  status: 'RECEIVED' | 'PRAYING' | 'ANSWERED' | 'CLOSED';
  isStillStanding: boolean;
  requesterUpdate: string | null;
  createdAt: string;
}

const STATUS_TONE = { RECEIVED: 'neutral', PRAYING: 'gold', ANSWERED: 'green', CLOSED: 'neutral' } as const;
const STATUS_LABEL = { RECEIVED: 'Received', PRAYING: 'Praying', ANSWERED: 'Answered', CLOSED: 'Closed' } as const;

const CATEGORIES = [
  { value: 'healing', label: 'Healing' },
  { value: 'family', label: 'Family' },
  { value: 'finances', label: 'Finances' },
  { value: 'guidance', label: 'Guidance' },
  { value: 'salvation', label: 'Salvation of a loved one' },
  { value: 'other', label: 'Other' },
];

export default function MyPrayerPage() {
  const { portalFetch } = usePortalApi();
  const { profile } = useAuth();
  const [requests, setRequests] = useState<PrayerRequestItem[] | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function reload() {
    const data = await portalFetch<PrayerRequestItem[]>('/prayer/requests/me');
    setRequests(data);
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);
    try {
      await portalFetch('/prayer/requests', {
        method: 'POST',
        body: JSON.stringify({
          category: formData.get('category'),
          request: formData.get('request'),
          isUrgent: formData.get('isUrgent') === 'on',
        }),
      });
      await reload();
      event.currentTarget.reset();
    } finally {
      setIsSubmitting(false);
    }
  }

  async function sendUpdate(id: string, state: 'STILL_PRAYING' | 'NEWS' | 'ANSWERED', note?: string) {
    await portalFetch(`/prayer/requests/${id}/update`, { method: 'POST', body: JSON.stringify({ state, note }) });
    await reload();
  }

  async function markStillStanding(id: string) {
    await portalFetch(`/prayer/requests/${id}/still-standing`, { method: 'POST' });
    await reload();
  }

  if (!requests) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading prayer requests" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-8 py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Prayer</h1>

      <Card>
        <CardBody>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <p className="text-sm text-ink-soft">
              Submitting as {profile?.firstName} {profile?.lastName}
            </p>
            <Select name="category" label="Category" required options={CATEGORIES} />
            <Textarea name="request" label="Your prayer request" required rows={4} />
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="isUrgent" className="h-4 w-4 rounded border-ink/30" />
              This is urgent
            </label>
            <Button type="submit" intent="primary" disabled={isSubmitting} className="self-start">
              {isSubmitting ? 'Submitting…' : 'Submit Request'}
            </Button>
          </form>
        </CardBody>
      </Card>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">My Requests</h2>
        {requests.length === 0 ? (
          <EmptyState icon={<HandHeart className="h-8 w-8 text-ink-faint" />} title="No prayer requests yet" />
        ) : (
          <div className="flex flex-col gap-3">
            {requests.map((request) => (
              <Card key={request.id}>
                <CardBody className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-ink">{request.request}</p>
                    <p className="mt-1 text-xs text-ink-faint">{new Date(request.createdAt).toLocaleDateString('en-GB')}</p>
                    {request.requesterUpdate && <p className="mt-2 text-[15px] text-ink-soft">Your update: {request.requesterUpdate}</p>}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Badge tone={STATUS_TONE[request.status]}>{STATUS_LABEL[request.status]}</Badge>
                    {request.status === 'ANSWERED' && !request.isStillStanding && (
                      <button onClick={() => markStillStanding(request.id)} className="text-xs font-medium text-navy hover:underline">
                        Still Standing
                      </button>
                    )}
                    {request.status === 'ANSWERED' && (
                      <Link href={`/portal/testimony?prayer=${request.id}`} className="text-sm font-semibold text-gold-700 hover:underline">
                        Share your testimony
                      </Link>
                    )}
                  </div>
                  </div>
                  {(request.status === 'RECEIVED' || request.status === 'PRAYING') && (
                    <PrayerUpdate onSend={(state, note) => sendUpdate(request.id, state, note)} />
                  )}
                </CardBody>
              </Card>
            ))}
          </div>
        )}
      </section>
    </Container>
  );
}
