'use client';

import { Container } from '@/components/ui';
import { FeedbackForm } from '@/components/forms/FeedbackForm';
import { usePortalApi } from '@/hooks/usePortalApi';

export default function PortalFeedbackPage() {
  const { portalFetch } = usePortalApi();
  return (
    <Container className="py-8">
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <h1 className="font-display text-2xl font-semibold text-ink">Give feedback</h1>
        <p className="text-[15px] text-ink-soft">Read by the pastors. Tick &ldquo;Send anonymously&rdquo; if you&apos;d rather we didn&apos;t know it was you.</p>
        <FeedbackForm member send={portalFetch} />
      </div>
    </Container>
  );
}
