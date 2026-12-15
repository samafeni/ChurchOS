'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { Button, Input, Select, Card, CardBody, EmptyState, Textarea } from '@/components/ui';
import { apiFetch, ApiError } from '@/services/api-client';
import { isValidPhone, PHONE_ERROR, PHONE_HINT } from '@/lib/phone';
import { church } from '@churchos/church-config';

interface Slot {
  startsAt: string;
  label: string;
}

// Book time with the pastor: pick one of the free slots (UK time). The
// pastors are told straight away and you hear back by email once it is
// confirmed, moved or declined.
export function BookAppointmentForm() {
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [day, setDay] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<Slot[]>('/appointments/slots').then(setSlots).catch(() => setSlots([]));
  }, []);

  const days = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const s of slots ?? []) {
      const [d] = s.label.split(', ');
      map.set(d, [...(map.get(d) ?? []), s]);
    }
    return map;
  }, [slots]);

  useEffect(() => {
    if (!day && days.size) setDay([...days.keys()][0]);
  }, [days, day]);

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
      await apiFetch('/appointments', {
        method: 'POST',
        body: JSON.stringify({
          mode: formData.get('mode'),
          scheduledAt: formData.get('scheduledAt'),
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
          There are no free appointment times in the next four weeks. Please email {church.email} and we&apos;ll find a time.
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
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Day" value={day} onChange={(e) => setDay(e.target.value)} options={[...days.keys()].map((d) => ({ value: d, label: d }))} />
            <Select
              key={day}
              name="scheduledAt"
              label="Time (UK)"
              required
              options={(days.get(day) ?? []).map((s) => ({ value: s.startsAt, label: s.label.split(', ')[1] }))}
            />
          </div>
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
