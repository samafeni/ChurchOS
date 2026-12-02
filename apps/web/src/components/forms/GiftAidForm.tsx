'use client';

import { FormEvent, useState } from 'react';
import { Button, Input, Card, CardBody, EmptyState } from '@/components/ui';
import { apiFetch } from '@/services/api-client';
import { BadgeCheck } from 'lucide-react';

// Standalone at /gift-aid, and reused inline on /give for UK donors —
// "auto-matches by email" (§6.10) happens server-side, not here.
export function GiftAidForm() {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    try {
      await apiFetch('/giving/gift-aid-declarations', {
        method: 'POST',
        body: JSON.stringify({
          email: formData.get('email') || undefined,
          isUkTaxpayer: true,
          homeAddress: formData.get('homeAddress'),
          postcode: formData.get('postcode'),
        }),
      });
      setSubmitted(true);
    } catch {
      setError('Something went wrong — please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <EmptyState
        icon={<BadgeCheck className="h-8 w-8 text-green-700" />}
        title="Gift Aid declaration recorded"
        description="Thank you — this means we can claim an extra 25p for every £1 you give, at no extra cost to you."
      />
    );
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input name="email" type="email" label="Email" required />
          <Input name="homeAddress" label="Home address" required />
          <Input name="postcode" label="Postcode" required />
          {error && <p className="text-[15px] text-red-700">{error}</p>}
          <Button type="submit" intent="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Submitting…' : 'Confirm Gift Aid Declaration'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
