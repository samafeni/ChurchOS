'use client';

import { FormEvent, useState } from 'react';
import { Button, Input, Select, Card, CardBody, EmptyState } from '@/components/ui';
import { apiFetch } from '@/services/api-client';
import { CalendarCheck } from 'lucide-react';

// In Person → venue details sent; Online → Teams link sent (§12.1) — both
// happen once the Pastor confirms in the admin calendar (Phase 11), not at
// booking time, so this just records the request as REQUESTED.
export function BookAppointmentForm() {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const scheduledAt = new Date(formData.get('scheduledAt') as string).toISOString();

    try {
      await apiFetch('/appointments', {
        method: 'POST',
        body: JSON.stringify({
          mode: formData.get('mode'),
          scheduledAt,
          guestName: formData.get('guestName'),
          guestEmail: formData.get('guestEmail'),
          guestPhone: formData.get('guestPhone') || undefined,
        }),
      });
      setSubmitted(true);
    } catch {
      setError('Something went wrong requesting that slot — please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <EmptyState
        icon={<CalendarCheck className="h-8 w-8 text-green-700" />}
        title="Appointment requested"
        description="The Pastor will confirm your slot — you'll get the venue details or a Teams link once confirmed."
      />
    );
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Select
            name="mode"
            label="In person or online?"
            required
            options={[
              { value: 'IN_PERSON', label: 'In Person' },
              { value: 'ONLINE', label: 'Online (Teams)' },
            ]}
          />
          <Input name="scheduledAt" type="datetime-local" label="Preferred date & time" required />
          <Input name="guestName" label="Your name" required />
          <Input name="guestEmail" type="email" label="Email" required />
          <Input name="guestPhone" type="tel" label="Phone (optional)" />
          {error && <p className="text-[15px] text-red-700">{error}</p>}
          <Button type="submit" intent="secondary" disabled={isSubmitting}>
            {isSubmitting ? 'Requesting…' : 'Book Appointment'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
