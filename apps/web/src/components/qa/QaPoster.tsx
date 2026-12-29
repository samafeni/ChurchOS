'use client';

import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { Button, Container, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';

// The poster for the door: workers scan it when they arrive. The same
// poster works every week (it checks them in to whichever service is on).
export function QaPoster() {
  const { portalFetch } = usePortalApi();
  const [p, setP] = useState<{ url: string; svg: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    portalFetch<{ url: string; svg: string }>('/qa/checkin-poster').then(setP).catch((e) => setError(e instanceof ApiError && e.detail ? e.detail : 'Could not make the poster.'));
  }, [portalFetch]);

  if (error) return <Container className="py-8"><p className="text-red-700">{error}</p></Container>;
  if (!p) return <Container className="py-8"><Spinner /></Container>;
  return (
    <Container className="flex flex-col items-center gap-6 py-8">
      <div className="print:hidden"><Button type="button" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden /> Print poster</Button></div>
      <div className="flex w-full max-w-xl flex-col items-center gap-5 rounded-3xl border-4 border-midnight bg-white p-10 text-center print:border-0">
        <p className="font-display text-[15px] font-semibold uppercase tracking-[0.2em] text-brass-dark">RCCG Carlisle Prayer Chapel</p>
        <h1 className="font-display text-4xl font-semibold text-midnight">Workers: check in here</h1>
        <p className="text-lg text-ink-soft">Scan with your phone camera when you arrive. You&apos;ll sign in to the portal and your arrival time is recorded.</p>
        <div className="w-72" dangerouslySetInnerHTML={{ __html: p.svg }} />
        <p className="text-[15px] text-ink-soft">Thank you for serving. &ldquo;Let all things be done decently and in order.&rdquo; 1 Corinthians 14:40</p>
      </div>
    </Container>
  );
}
