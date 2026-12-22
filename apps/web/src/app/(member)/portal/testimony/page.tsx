'use client';

import { useEffect, useState } from 'react';
import { TestimonyForm } from '@/components/forms/TestimonyForm';
import { Heart } from 'lucide-react';
import { Container, Card, CardBody, Badge, Input, Select, Textarea, Button, EmptyState, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

interface TestimonyItem {
  id: string;
  type: 'WRITTEN' | 'VIDEO' | 'LIVE';
  liveSunday?: string | null;
  content: string | null;
  isAnonymous: boolean;
  status: 'PENDING' | 'APPROVED' | 'FEATURED' | 'REJECTED' | 'RESUBMISSION_REQUESTED';
  createdAt: string;
}

const STATUS_TONE = {
  PENDING: 'gold',
  APPROVED: 'green',
  FEATURED: 'green',
  REJECTED: 'red',
  RESUBMISSION_REQUESTED: 'red',
} as const;

export default function MyTestimonyPage() {
  const { portalFetch } = usePortalApi();
  const [testimonies, setTestimonies] = useState<TestimonyItem[] | null>(null);
  // Opened from "share your testimony" for an answered prayer.
  const [prayerId, setPrayerId] = useState<string | null>(null);
  useEffect(() => setPrayerId(new URLSearchParams(window.location.search).get('prayer')), []);

  async function reload() {
    const data = await portalFetch<TestimonyItem[]>('/testimonies/me');
    setTestimonies(data);
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!testimonies) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading testimonies" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-8 py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Testimony</h1>
      {prayerId && (
        <p className="rounded-2xl bg-forest/10 px-4 py-3 text-[16px] text-forest">
          Praise God for your answered prayer! Share what He has done below.
        </p>
      )}

      <TestimonyForm member send={portalFetch} onDone={reload} />

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">My Testimonies</h2>
        {testimonies.length === 0 ? (
          <EmptyState icon={<Heart className="h-8 w-8 text-ink-faint" />} title="No testimonies yet" />
        ) : (
          <div className="flex flex-col gap-3">
            {testimonies.map((testimony) => (
              <Card key={testimony.id}>
                <CardBody className="flex items-center justify-between gap-4">
                  <p className="text-ink">
                    {testimony.type === 'LIVE'
                      ? `Sharing live in church${testimony.liveSunday ? ` on Sunday ${testimony.liveSunday.slice(0, 10).split('-').reverse().join('/')}` : ''}`
                      : testimony.content ?? 'Video testimony'}
                  </p>
                  <Badge tone={STATUS_TONE[testimony.status]}>{testimony.status.replace(/_/g, ' ')}</Badge>
                </CardBody>
              </Card>
            ))}
          </div>
        )}
      </section>
    </Container>
  );
}
