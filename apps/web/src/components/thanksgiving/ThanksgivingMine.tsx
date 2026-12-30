'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { HeartHandshake } from 'lucide-react';
import { Button, Card, CardBody, Container, Input, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useAuth } from '@/lib/auth-context';
import { ApiError } from '@/services/api-client';
import { FamilyPicker, PickedFamily } from './FamilyPicker';
import { InviteShare } from './InviteShare';
import { Booking, familyLabel, REASONS, reasonLabel, Sunday } from './types';

interface Mine { family: PickedFamily | null; sundays: Sunday[]; bookings: Booking[] }

// Members choose their own household's thanksgiving Sunday (January to March).
// Staff can also search and book for any registered family.
export function ThanksgivingMine() {
  const { portalFetch } = usePortalApi();
  const { person } = useAuth();
  const staff = Boolean(person?.roles?.some((x) => ['ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN'].includes(x)));
  const [data, setData] = useState<Mine | null>(null);
  const [family, setFamily] = useState<PickedFamily | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const load = useCallback(() => {
    portalFetch<Mine>('/thanksgiving/mine')
      .then((d) => {
        setData(d);
        setFamily((f) => f ?? d.family);
      })
      .catch(() => setData({ family: null, sundays: [], bookings: [] }));
  }, [portalFetch]);
  useEffect(() => {
    load();
  }, [load]);

  const mine = data?.bookings[0];
  const r = reason ?? mine?.reason ?? 'NEW_YEAR';

  async function book(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!family?.id) return setMsg({ ok: false, text: staff ? 'Please pick the family from the list.' : 'Please set up your household first.' });
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMsg(null);
    try {
      await portalFetch('/thanksgiving/mine', { method: 'POST', body: JSON.stringify({ sunday: f.get('sunday'), familyId: family.id, reason: r, note: f.get('note') }) });
      setMsg({ ok: true, text: 'Thank you! The pastors have your Sunday.' });
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError && err.detail ? err.detail : 'Could not book. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <Container className="py-8"><Spinner /></Container>;
  const register = (
    <>Not on the list? Families appear once their household is set up. <Link href="/portal/profile#household" className="font-semibold text-navy underline">Set up my household</Link></>
  );
  return (
    <Container className="flex max-w-2xl flex-col gap-5 py-8">
      <div>
        <h1 className="flex items-center gap-2 font-display text-2xl font-semibold text-ink"><HeartHandshake className="h-6 w-6 text-brass" aria-hidden /> Family thanksgiving</h1>
        <p className="mt-1 text-[15px] text-ink-soft">Choose a Sunday between January and March 2027 for your family to give thanks to God in the service. You can also tell us on the church WhatsApp or the chat on our website.</p>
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
      {mine && (
        <Card>
          <CardBody>
            <InviteShare key={`${mine.id}-${mine.sunday}`} bookingId={mine.id} />
          </CardBody>
        </Card>
      )}
      {!data.family && (
        <Card className="border-brass/40 bg-brass/5">
          <CardBody className="text-[15px] text-ink">
            Your household isn&apos;t set up on the portal yet. Setting it up helps the church plan for every family: adults, children, women and men. <Link href="/portal/profile#household" className="font-semibold text-navy underline">Set up my household</Link>
          </CardBody>
        </Card>
      )}
      {data.sundays.length ? (
        <Card>
          <CardBody>
            <form onSubmit={book} className="flex flex-col gap-4">
              {staff ? (
                <FamilyPicker value={family} onChange={setFamily} notListed={register} />
              ) : data.family ? (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[15px] font-medium text-ink">Family</span>
                  <div className="flex h-11 items-center rounded-lg border border-navy/30 bg-navy-50 px-3 font-medium text-ink">{data.family.name}</div>
                  <span className="text-sm text-ink-soft">Booking for a friend&apos;s family? Ask them to book, or tell the pastors.</span>
                </div>
              ) : null}
              <label className="flex flex-col gap-1.5 text-[15px] font-medium text-ink">
                Sunday
                <select name="sunday" required defaultValue={mine?.sunday} className="h-11 rounded-lg border border-ink/15 bg-white px-3 font-normal">
                  {data.sundays.map((s) => <option key={s.sunday} value={s.sunday}>{s.label}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[15px] font-medium text-ink">
                Reason
                <select value={r} onChange={(e) => setReason(e.target.value)} className="h-11 rounded-lg border border-ink/15 bg-white px-3 font-normal">
                  {REASONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </label>
              <Input name="note" label={r === 'OTHER' ? 'What are you thanking God for?' : 'Details (optional)'} placeholder={r === 'BIRTHDAY' ? "e.g. Dad's 50th" : r === 'WEDDING_ANNIVERSARY' ? 'e.g. 25 years' : ''} defaultValue={mine?.note ?? ''} required={r === 'OTHER'} autoComplete="off" />
              <div><Button type="submit" disabled={busy || !family?.id}>{mine ? 'Change our Sunday' : 'Book our Sunday'}</Button></div>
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
