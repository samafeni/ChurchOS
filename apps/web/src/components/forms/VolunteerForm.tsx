'use client';

import { FormEvent, useState } from 'react';
import { HeartHandshake } from 'lucide-react';
import { Button, Input, Select, Textarea, Card, CardBody, EmptyState } from '@/components/ui';
import { apiFetch } from '@/services/api-client';
import { isValidPhone, PHONE_ERROR, PHONE_HINT } from '@/lib/phone';
import { church } from '@churchos/church-config';

// Volunteer sign-up for the church's outreach (Clean Carlisle for church 1).
// Routed through the Feedback module (type=GENERAL), the same inbox the Contact form uses, with a clear
// "[<outreach> volunteer]" prefix so the pastor can spot and filter
// sign-ups without a new database table. A dedicated volunteers list can
// replace this once the initiative needs rotas and reminders.
export function VolunteerForm({ outreachName }: { outreachName: string }) {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const f = new FormData(event.currentTarget);
    if (!isValidPhone(f.get('phone'))) {
      setIsSubmitting(false);
      return setError(PHONE_ERROR);
    }
    const lines = [
      `[${outreachName} volunteer]`,
      `Phone: ${f.get('phone') || 'not given'}`,
      `Coming: ${f.get('groupSize')}`,
      `Best time: ${f.get('availability')}`,
      `Church member: ${f.get('member')}`,
      '',
      String(f.get('message') || '').trim() || '(no message)',
    ];

    try {
      await apiFetch('/feedback', {
        method: 'POST',
        body: JSON.stringify({
          type: 'GENERAL',
          guestName: f.get('guestName'),
          guestEmail: f.get('guestEmail'),
          content: lines.join('\n'),
        }),
      });
      setSubmitted(true);
    } catch {
      setError('Something went wrong. Please try again, or message us on WhatsApp.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <EmptyState
        icon={<HeartHandshake className="h-8 w-8 text-forest" />}
        title="Thank you for signing up"
        description="We'll be in touch with the date and meeting point of the next clean-up."
      />
    );
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input label="Your name" name="guestName" required autoComplete="name" />
          <Input label="Email" name="guestEmail" type="email" required autoComplete="email" />
          <Input label="Phone" name="phone" type="tel" required autoComplete="tel" hint={PHONE_HINT} />
          <Select
            label="How many of you are coming?"
            name="groupSize"
            options={[
              { value: 'Just me', label: 'Just me' },
              { value: '2', label: '2 people' },
              { value: '3-5', label: '3 to 5 people' },
              { value: '6+ (group or family)', label: '6 or more (a group or family)' },
            ]}
          />
          <Select
            label="When suits you best?"
            name="availability"
            options={[
              { value: 'Saturdays', label: 'Saturdays' },
              { value: 'Weekday evenings', label: 'Weekday evenings' },
              { value: 'Any time', label: 'Any time' },
            ]}
          />
          <Select
            label={`Are you part of ${church.name}?`}
            name="member"
            options={[
              { value: 'No, I live or work locally', label: 'No, I live or work locally' },
              { value: 'Yes', label: 'Yes' },
            ]}
          />
          <Textarea label="Anything we should know? (optional)" name="message" rows={3} />
          <label className="flex items-start gap-3 text-[15px] text-[#5A5F6E]">
            <input type="checkbox" required className="mt-1 h-4 w-4 accent-[#0B4D2C]" />
            I&apos;m 18 or over, or I&apos;ll come with a parent or guardian who is volunteering too.
          </label>
          {error && <p className="text-[15px] text-red-700">{error}</p>}
          <Button type="submit" size="lg" disabled={isSubmitting}>
            {isSubmitting ? 'Sending…' : 'Sign me up'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
