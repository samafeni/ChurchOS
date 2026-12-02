'use client';

import { FormEvent, useState } from 'react';
import { Button, Input, Card, CardBody, EmptyState } from '@/components/ui';
import { apiFetch } from '@/services/api-client';
import { CheckCircle2 } from 'lucide-react';

export function RsvpForm({ eventId }: { eventId: string }) {
  const [submitted, setSubmitted] = useState<'confirmed' | 'waitlisted' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    try {
      const rsvp = await apiFetch<{ status: 'CONFIRMED' | 'WAITLISTED' }>(`/events/${eventId}/rsvp`, {
        method: 'POST',
        body: JSON.stringify({
          guestName: formData.get('guestName'),
          guestEmail: formData.get('guestEmail'),
          guestCount: Number(formData.get('guestCount') ?? 0),
        }),
      });
      setSubmitted(rsvp.status === 'WAITLISTED' ? 'waitlisted' : 'confirmed');
    } catch {
      setError('This event is full, or something went wrong. Please try again or contact us directly.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <EmptyState
        icon={<CheckCircle2 className="h-8 w-8 text-green-700" />}
        title={submitted === 'waitlisted' ? "You're on the waitlist" : "You're confirmed!"}
        description={
          submitted === 'waitlisted'
            ? "This event is at capacity — we'll let you know if a spot opens up."
            : "A confirmation is on its way, and we'll remind you the day before."
        }
      />
    );
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input name="guestName" label="Your name" required />
          <Input name="guestEmail" type="email" label="Email" required />
          <Input name="guestCount" type="number" min={0} defaultValue={0} label="Number of additional guests" />
          {error && <p className="text-[15px] text-red-700">{error}</p>}
          <Button type="submit" intent="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Submitting…' : 'RSVP'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
