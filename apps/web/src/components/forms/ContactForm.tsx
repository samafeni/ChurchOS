'use client';

import { FormEvent, useState } from 'react';
import { Button, Input, Textarea, Card, CardBody, EmptyState } from '@/components/ui';
import { apiFetch } from '@/services/api-client';
import { MailCheck } from 'lucide-react';

// "All subjects → pastor@rccgcarlisle.org" (§6.11) — routed through the
// Feedback module (type=GENERAL) rather than a bespoke ContactMessage
// entity; see the schema note on Feedback.guestEmail for why that's a
// reasonable reuse rather than a stretch.
export function ContactForm() {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    try {
      await apiFetch('/feedback', {
        method: 'POST',
        body: JSON.stringify({
          type: 'GENERAL',
          guestName: formData.get('guestName'),
          guestEmail: formData.get('guestEmail'),
          content: `Subject: ${formData.get('subject')}\n\n${formData.get('message')}`,
        }),
      });
      setSubmitted(true);
    } catch {
      setError('Something went wrong — please try again, or email us directly.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <EmptyState
        icon={<MailCheck className="h-8 w-8 text-green-700" />}
        title="Message sent"
        description="We'll get back to you as soon as we can."
      />
    );
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input name="guestName" label="Your name" required />
          <Input name="guestEmail" type="email" label="Email" required />
          <Input name="subject" label="Subject" required />
          <Textarea name="message" label="Message" required rows={5} />
          {error && <p className="text-[15px] text-red-700">{error}</p>}
          <Button type="submit" intent="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Sending…' : 'Send Message'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
