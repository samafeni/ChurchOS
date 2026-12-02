'use client';

import { FormEvent, useState } from 'react';
import { Button, Input, Card, CardBody } from '@/components/ui';
import { apiFetch } from '@/services/api-client';

// "Name + Email before a Teams link is shown" (§6.6) — the join link only
// ever reaches the client after this succeeds, never rendered up front.
export function OnlineCaptureForm({ eventId }: { eventId: string }) {
  const [joinLink, setJoinLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    try {
      const result = await apiFetch<{ onlineJoinLink: string | null }>('/events/public-capture', {
        method: 'POST',
        body: JSON.stringify({
          eventId,
          name: formData.get('name'),
          email: formData.get('email'),
        }),
      });
      setJoinLink(result.onlineJoinLink ?? 'pending');
    } catch {
      setError('Something went wrong — please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (joinLink) {
    return (
      <Card>
        <CardBody>
          {joinLink === 'pending' ? (
            <p className="text-ink-soft">Thanks! The join link will be emailed to you before the event.</p>
          ) : (
            <a href={joinLink} target="_blank" rel="noopener noreferrer" className="font-medium text-navy hover:underline">
              Join on Microsoft Teams →
            </a>
          )}
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input name="name" label="Your name" required />
          <Input name="email" type="email" label="Email" required />
          {error && <p className="text-[15px] text-red-700">{error}</p>}
          <Button type="submit" intent="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Please wait…' : 'Get the join link'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
