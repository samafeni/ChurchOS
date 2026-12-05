'use client';

import { FormEvent, useState } from 'react';
import { Button, Input, Select, Textarea, Card, CardBody, EmptyState } from '@/components/ui';
import { apiFetch } from '@/services/api-client';
import { HandHeart } from 'lucide-react';
import { isValidPhone, PHONE_ERROR, PHONE_HINT } from '@/lib/phone';

const CATEGORIES = [
  { value: 'healing', label: 'Healing' },
  { value: 'family', label: 'Family' },
  { value: 'finances', label: 'Finances' },
  { value: 'guidance', label: 'Guidance' },
  { value: 'salvation', label: 'Salvation of a loved one' },
  { value: 'other', label: 'Other' },
];

export function PrayerRequestForm() {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    if (!isValidPhone(formData.get('guestPhone'))) {
      setIsSubmitting(false);
      return setError(PHONE_ERROR);
    }
    try {
      await apiFetch('/prayer/requests', {
        method: 'POST',
        body: JSON.stringify({
          guestName: formData.get('guestName') || undefined,
          guestEmail: formData.get('guestEmail') || undefined,
          guestPhone: formData.get('guestPhone') || undefined,
          category: formData.get('category'),
          request: formData.get('request'),
          isUrgent: formData.get('isUrgent') === 'on',
          shareAnonymously: formData.get('shareAnonymously') === 'on',
        }),
      });
      setSubmitted(true);
    } catch {
      setError('Something went wrong submitting your request — please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <EmptyState
        icon={<HandHeart className="h-8 w-8 text-green-700" />}
        title="We're praying with you"
        description="Someone from our prayer team has received your request."
      />
    );
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input name="guestName" label="Name" required />
          <Input name="guestEmail" type="email" label="Email" required />
          <Input name="guestPhone" type="tel" label="Phone" required autoComplete="tel" hint={PHONE_HINT} />
          <Select name="category" label="Category" required options={CATEGORIES} />
          <Textarea name="request" label="Your prayer request" required rows={5} />

          <label className="flex items-center gap-2 text-[15px] text-ink">
            <input type="checkbox" name="isUrgent" className="h-4 w-4 rounded border-ink/30" />
            This is urgent
          </label>
          <label className="flex items-center gap-2 text-[15px] text-ink">
            <input type="checkbox" name="shareAnonymously" className="h-4 w-4 rounded border-ink/30" />
            I'm comfortable sharing this anonymously with our prayer team
          </label>

          {error && <p className="text-[15px] text-red-700">{error}</p>}

          <Button type="submit" intent="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Submitting…' : 'Submit Request'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
