'use client';

import { church } from '@churchos/church-config';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { HeartHandshake, Trash2 } from 'lucide-react';
import { Button, Card, CardBody, Container, Input, Spinner } from '@/components/ui';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { FamilyPicker, PickedFamily } from './FamilyPicker';
import { Booking, familyLabel, REASONS, reasonLabel, SOURCE, Sunday } from './types';

// Family thanksgiving list (January to March): requests from the
// website chat and the portal arrive here; staff can add, move or remove.
export function ThanksgivingAdmin() {
  const { portalFetch } = usePortalApi();
  const ask = useConfirm();
  const [data, setData] = useState<{ sundays: Sunday[]; bookings: Booking[] } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('NEW_YEAR');
  const [family, setFamily] = useState<PickedFamily | null>(null);

  const load = useCallback(() => {
    portalFetch<{ sundays: Sunday[]; bookings: Booking[] }>('/thanksgiving').then(setData).catch(() => setMsg({ ok: false, text: 'Could not load the list.' }));
  }, [portalFetch]);
  useEffect(() => {
    load();
  }, [load]);

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (!family) return setMsg({ ok: false, text: 'Search for the family first.' });
    setBusy(true);
    setMsg(null);
    try {
      const r = await portalFetch<{ already: boolean }>('/thanksgiving', {
        method: 'POST',
        body: JSON.stringify({ sunday: f.get('sunday'), familyId: family.id, familyName: family.surname, contactName: f.get('contactName'), phone: f.get('phone'), reason, note: f.get('note') }),
      });
      setMsg({ ok: true, text: r.already ? 'That family is already on that Sunday.' : `Added ${family.name}.` });
      setFamily(null);
      form.reset();
      setReason('NEW_YEAR');
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError && err.detail ? err.detail : 'Could not add.' });
    } finally {
      setBusy(false);
    }
  }

  async function move(b: Booking, sunday: string) {
    await portalFetch(`/thanksgiving/${b.id}`, { method: 'PATCH', body: JSON.stringify({ sunday }) });
    load();
  }

  async function remove(b: Booking) {
    if (!(await ask({ title: `Remove ${familyLabel(b.familyName)} from ${b.label}?`, impact: ['They will no longer be on the list.'], confirmLabel: 'Remove' }))) return;
    await portalFetch(`/thanksgiving/${b.id}`, { method: 'DELETE' });
    load();
  }

  if (!data) return <Container className="py-8"><Spinner /></Container>;
  const byDate = new Map<string, Booking[]>();
  for (const b of data.bookings) byDate.set(b.sunday, [...(byDate.get(b.sunday) ?? []), b]);
  const dates = [...new Set([...data.sundays.map((s) => s.sunday), ...byDate.keys()])].sort();
  const label = (d: string) => data.sundays.find((s) => s.sunday === d)?.label ?? data.bookings.find((b) => b.sunday === d)?.label ?? d;

  return (
    <Container className="flex max-w-4xl flex-col gap-6 py-8">
      <div>
        <h1 className="flex items-center gap-2 font-display text-2xl font-semibold text-ink"><HeartHandshake className="h-6 w-6 text-brass" aria-hidden /> Family thanksgiving</h1>
        <p className="mt-1 text-[15px] text-ink-soft">
          Families choose a Sunday from January to March. They can ask the chat on the website (&ldquo;We&apos;d like to do family thanksgiving&rdquo;) or use the portal, and you can add anyone who tells you. {church.pastors.together} and the Super Admins get the list by 8am every Sunday.
        </p>
      </div>

      <Card>
        <CardBody>
          <h2 className="mb-3 font-display text-lg font-semibold text-ink">Add a family</h2>
          <form onSubmit={add} className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[15px] font-medium text-ink">
              Sunday
              <select name="sunday" required className="h-11 rounded-lg border border-ink/15 bg-white px-3 font-normal">
                {data.sundays.map((s) => <option key={s.sunday} value={s.sunday}>{s.label}{s.booked ? ` (${s.booked} booked)` : ''}</option>)}
              </select>
            </label>
            <FamilyPicker value={family} onChange={setFamily} allowFree />
            <Input name="contactName" label="Contact (optional)" />
            <Input name="phone" type="tel" label="Phone (optional)" />
            <label className="flex flex-col gap-1.5 text-[15px] font-medium text-ink">
              Reason
              <select value={reason} onChange={(e) => setReason(e.target.value)} className="h-11 rounded-lg border border-ink/15 bg-white px-3 font-normal">
                {REASONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
            <Input name="note" label={reason === 'OTHER' ? 'What for?' : 'Details (optional)'} placeholder={reason === 'OTHER' ? 'e.g. New baby, graduation' : reason === 'BIRTHDAY' ? "e.g. Dad's 50th" : ''} required={reason === 'OTHER'} />
            <div className="sm:col-span-2"><Button type="submit" disabled={busy}>Add to the list</Button></div>
          </form>
          {msg && <p className={`mt-3 text-[15px] ${msg.ok ? 'text-green-700' : 'text-red-700'}`} role="status">{msg.text}</p>}
        </CardBody>
      </Card>

      <div className="flex flex-col gap-3">
        {dates.map((d) => {
          const list = byDate.get(d) ?? [];
          return (
            <Card key={d}>
              <CardBody className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-ink">{label(d)}</h3>
                  <span className="text-sm text-ink-soft">{list.length ? `${list.length} ${list.length === 1 ? 'family' : 'families'}` : 'Open'}</span>
                </div>
                {list.map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center gap-3 rounded-lg bg-ivory px-3 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="font-medium text-ink">{familyLabel(b.familyName)}</span>
                      {!b.familyId && <span className="ml-2 rounded-full bg-brass/15 px-2 py-0.5 text-xs font-medium text-ink">Not registered</span>}
                      <span className="block text-sm text-ink-soft">
                        {[reasonLabel(b.reason, b.note), b.contactName, b.phone, SOURCE[b.source] ?? b.source].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <select value={b.sunday} onChange={(e) => move(b, e.target.value)} className="h-9 rounded-lg border border-ink/15 bg-white px-2 text-sm" aria-label="Move to another Sunday">
                      {data.sundays.map((s) => <option key={s.sunday} value={s.sunday}>{s.label}</option>)}
                      {!data.sundays.some((s) => s.sunday === b.sunday) && <option value={b.sunday}>{b.label}</option>}
                    </select>
                    <button type="button" onClick={() => remove(b)} aria-label="Remove" className="rounded-lg p-2 text-ink-soft hover:bg-ink/5"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </CardBody>
            </Card>
          );
        })}
      </div>
    </Container>
  );
}
