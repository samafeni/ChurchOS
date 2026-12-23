'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { Button, Input, Select, Card, CardBody, EmptyState, Textarea } from '@/components/ui';
import { apiFetch, ApiError } from '@/services/api-client';
import { isValidPhone, PHONE_ERROR, PHONE_HINT } from '@/lib/phone';

interface Slot {
  startsAt: string;
  label: string;
}

// Book time with the pastor: pick one of the free slots (UK time). The
// pastors are told straight away and you hear back by email once it is
// confirmed, moved or declined.
export function BookAppointmentForm() {
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [chosen, setChosen] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<Slot[]>('/appointments/slots').then(setSlots).catch(() => setSlots([]));
  }, []);

  // Group by UK date and show each time on its own button. Formatted here
  // from startsAt rather than split out of the label, whose punctuation
  // varies by server.
  const days = useMemo(() => {
    const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
    const map = new Map<string, Slot[]>();
    for (const s of slots ?? []) {
      const d = day.format(new Date(s.startsAt)).replace(',', '');
      map.set(d, [...(map.get(d) ?? []), s]);
    }
    return map;
  }, [slots]);
  const timeOf = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));


  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);
    if (!chosen) {
      setIsSubmitting(false);
      return setError('Please choose a date and time.');
    }
    if (!isValidPhone(formData.get('guestPhone'))) {
      setIsSubmitting(false);
      return setError(PHONE_ERROR);
    }
    try {
      await apiFetch('/appointments', {
        method: 'POST',
        body: JSON.stringify({
          mode: formData.get('mode'),
          scheduledAt: chosen,
          guestName: formData.get('guestName'),
          guestEmail: formData.get('guestEmail'),
          guestPhone: formData.get('guestPhone') || undefined,
          reason: formData.get('reason') || undefined,
        }),
      });
      setSubmitted(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setError('That time has just been taken. Please choose another.');
        setChosen('');
        apiFetch<Slot[]>('/appointments/slots').then(setSlots).catch(() => undefined);
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <EmptyState
        icon={<CalendarCheck className="h-8 w-8 text-green-700" />}
        title="Appointment requested"
        description="Thank you. The pastor will confirm your time by email, with the venue or the online joining link."
      />
    );
  }

  if (slots && !slots.length) {
    return (
      <Card>
        <CardBody className="text-[16px] text-[#3E4456]">
          There are no free appointment times in the next four weeks. Please email hello@rccgcarlisle.org and we&apos;ll find a time.
        </CardBody>
      </Card>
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
              { value: 'IN_PERSON', label: 'In person' },
              { value: 'ONLINE', label: 'Online' },
            ]}
          />
          <fieldset>
            <legend className="mb-2 text-[16px] font-semibold text-ink">Choose a date and time (UK time)</legend>
            {!slots ? (
              <p className="text-[15px] text-ink-soft">Loading free times…</p>
            ) : (
              <div className="flex flex-col divide-y divide-ivory-line rounded-2xl border border-ivory-line bg-white">
                {[...days.entries()].slice(0, showAll ? undefined : 7).map(([d, times]) => (
                  <div key={d} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
                    <p className="w-48 shrink-0 font-semibold text-midnight">{d}</p>
                    <div className="flex flex-wrap gap-2">
                      {times.map((s) => (
                        <button
                          key={s.startsAt}
                          type="button"
                          aria-pressed={chosen === s.startsAt}
                          onClick={() => setChosen(s.startsAt)}
                          className={`rounded-full border px-3 py-1.5 text-[15px] ${
                            chosen === s.startsAt ? 'border-midnight bg-midnight text-white' : 'border-ivory-line bg-ivory text-ink hover:border-midnight'
                          }`}
                        >
                          {timeOf(s.startsAt)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {days.size > 7 && !showAll && (
              <button type="button" onClick={() => setShowAll(true)} className="mt-2 text-[15px] font-semibold text-navy underline">
                Show more dates
              </button>
            )}
            {chosen && (
              <p className="mt-2 text-[15px] text-forest">
                You&apos;ve chosen {new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(chosen)).replace(',', '')} at {timeOf(chosen)}.
              </p>
            )}
          </fieldset>
          <Input name="guestName" label="Your name" required />
          <Input name="guestEmail" type="email" label="Email" required />
          <Input name="guestPhone" type="tel" label="Phone" required autoComplete="tel" hint={PHONE_HINT} />
          <Textarea name="reason" label="What would you like to talk about? (optional, kept private)" rows={3} maxLength={1000} />
          {error && <p className="text-[15px] text-red-700">{error}</p>}
          <Button type="submit" intent="secondary" disabled={isSubmitting || !slots}>
            {isSubmitting ? 'Requesting…' : 'Request appointment'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
