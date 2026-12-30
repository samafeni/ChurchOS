'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { HeartHandshake } from 'lucide-react';
import { Button, Card, CardBody, Container, Input, Spinner } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { Booking, familyLabel, REASONS, reasonLabel, Sunday } from './types';

// Members choose their family's thanksgiving Sunday (January to March).
export function ThanksgivingMine() {
  const { portalFetch } = usePortalApi();
  const { profile } = useAuth();
  const [data, setData] = useState<{ sundays: Sunday[]; bookings: Booking[] } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const load = useCallback(() => {
    portalFetch<{ sundays: Sunday[]; bookings: Booking[] }>('/thanksgiving/mine').then(setData).catch(() => setData({ sundays: [], bookings: [] }));
  }, [portalFetch]);
  useEffect(() => {
    load();
  }, [load]);

  async function book(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMsg(null);
    try {
      await portalFetch('/thanksgiving/mine', { method: 'POST', body: JSON.stringify({ sunday: f.get('sunday'), familyName: f.get('familyName'), reason: reason ?? data?.bookings[0]?.reason ?? 'NEW_YEAR', note: f.get('note') }) });
      setMsg({ ok: true, text: 'Thank you! The pastors have your Sunday.' });
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError && err.detail ? err.detail : 'Could not book. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <Container className="py-8"><Spinner /></Container>;
  const mine = data.bookings[0];
  const r = reason ?? mine?.reason ?? 'NEW_YEAR';
  return (
    <Container className="flex max-w-2xl flex-col gap-5 py-8">
      <div>
        <h1 className="flex items-center gap-2 font-display text-2xl font-semibold text-ink"><HeartHandshake className="h-6 w-6 text-brass" aria-hidden /> Family thanksgiving</h1>
        <p className="mt-1 text-[15px] text-ink-soft">Choose a Sunday between January and March 2027 for your family to give thanks to God in the service. You can also tell us on the church WhatsApp.</p>
      </div>
      {mine && (
        <Card className="border-green-200 bg-green-50">
          <CardBody>
            <p className="font-semibold text-ink">{familyLabel(mine.familyName)}: {mine.label}</p>
            <p className="text-[15px] text-ink-soft">{reasonLabel(mine.reason, mine.note)}</p>
            <p className="mt-1 text-sm text-ink-soft">To change the Sunday, choose another one below.</p>
          </CardBody>
        </Card>
      )}
      {data.sundays.length ? (
        <Card>
          <CardBody>
            <form onSubmit={book} className="flex flex-col gap-3">
              <label className="flex flex-col gap-1.5 text-[15px] font-medium text-ink">
                Sunday
                <select name="sunday" required defaultValue={mine?.sunday} className="h-11 rounded-lg border border-ink/15 bg-white px-3 font-normal">
                  {data.sundays.map((s) => <option key={s.sunday} value={s.sunday}>{s.label}</option>)}
                </select>
              </label>
              <Input name="familyName" label="Family name" defaultValue={mine?.familyName ?? profile?.lastName ?? ''} required />
              <label className="flex flex-col gap-1.5 text-[15px] font-medium text-ink">
                Reason
                <select value={r} onChange={(e) => setReason(e.target.value)} className="h-11 rounded-lg border border-ink/15 bg-white px-3 font-normal">
                  {REASONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </label>
              <Input name="note" label={r === 'OTHER' ? 'What are you thanking God for?' : 'Details (optional)'} defaultValue={mine?.note ?? ''} required={r === 'OTHER'} />
              <div><Button type="submit" disabled={busy}>{mine ? 'Change our Sunday' : 'Book our Sunday'}</Button></div>
              {msg && <p className={`text-[15px] ${msg.ok ? 'text-green-700' : 'text-red-700'}`} role="status">{msg.text}</p>}
            </form>
          </CardBody>
        </Card>
      ) : (
        <Card><CardBody className="text-[15px] text-ink-soft">The family thanksgiving season has finished. Thank you!</CardBody></Card>
      )}
    </Container>
  );
}
