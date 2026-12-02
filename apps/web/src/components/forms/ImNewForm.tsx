'use client';

import { FormEvent, useState } from 'react';
import { Button, Input, Select, Card, CardBody, EmptyState } from '@/components/ui';
import { apiFetch } from '@/services/api-client';
import { PartyPopper } from 'lucide-react';

// Two entry points, one smart form (spec §4.2):
// - Online (rccgcarlisle.org/im-new): Name, Email, Phone, How heard, Local to Carlisle?
// - In-church QR (?visit=sunday): Name, Email, Phone, Gender, First time / Visited before / Want to join
export function ImNewForm({ isInChurch, referralCode }: { isInChurch: boolean; referralCode?: string }) {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {
      firstName: formData.get('firstName'),
      lastName: formData.get('lastName'),
      email: formData.get('email'),
      phone: formData.get('phone') || undefined,
      referralCode: referralCode || undefined,
    };

    if (isInChurch) {
      payload.gender = formData.get('gender');
      payload.visitContext = formData.get('visitContext');
    } else {
      payload.howHeard = formData.get('howHeard') || undefined;
      payload.isLocalToCarlisle = formData.get('isLocalToCarlisle') === 'true';
    }

    try {
      await apiFetch('/people/public/im-new', { method: 'POST', body: JSON.stringify(payload) });
      setSubmitted(true);
    } catch {
      setError("Something went wrong submitting your details — please try again, or call the church office.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <EmptyState
        icon={<PartyPopper className="h-8 w-8 text-gold-700" />}
        title="You're on the list!"
        description="Check your email for a welcome message, and look out for a WhatsApp invite. We can't wait to meet you."
      />
    );
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input name="firstName" label="First name" required />
            <Input name="lastName" label="Last name" required />
          </div>
          <Input name="email" type="email" label="Email" required />
          <Input name="phone" type="tel" label="Phone (optional)" />

          {isInChurch ? (
            <>
              <Select
                name="gender"
                label="Gender"
                required
                options={[
                  { value: 'MALE', label: 'Male' },
                  { value: 'FEMALE', label: 'Female' },
                  { value: 'NOT_SPECIFIED', label: 'Prefer not to say' },
                ]}
              />
              <Select
                name="visitContext"
                label="This is..."
                required
                options={[
                  { value: 'FIRST_TIME', label: 'My first time here' },
                  { value: 'VISITED_BEFORE', label: "I've visited before" },
                  { value: 'WANT_TO_JOIN', label: 'I want to join' },
                ]}
              />
            </>
          ) : (
            <>
              <Input name="howHeard" label="How did you hear about us? (optional)" />
              <Select
                name="isLocalToCarlisle"
                label="Are you local to Carlisle?"
                options={[
                  { value: 'true', label: 'Yes' },
                  { value: 'false', label: 'No' },
                ]}
              />
            </>
          )}

          {error && <p className="text-[15px] text-red-700">{error}</p>}

          <Button type="submit" intent="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Submitting…' : "I'm New"}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
