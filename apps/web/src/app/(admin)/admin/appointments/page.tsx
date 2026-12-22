'use client';

import { useCallback, useEffect, useState } from 'react';
import { Container, Card, CardBody, Button, Badge, Spinner, EmptyState, Input, Textarea } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { CalendarDays } from 'lucide-react';

interface Appointment {
  id: string;
  mode: 'IN_PERSON' | 'ONLINE';
  scheduledAt: string;
  status: 'REQUESTED' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
  guestName: string | null;
  guestEmail: string | null;
  guestPhone: string | null;
  reason: string | null;
  teamsLink: string | null;
  responseNote: string | null;
}

interface Row {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  bufferMinutes: number;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TONE = { REQUESTED: 'gold', CONFIRMED: 'green', CANCELLED: 'red', COMPLETED: 'neutral' } as const;
const LABEL = { REQUESTED: 'Waiting', CONFIRMED: 'Confirmed', CANCELLED: 'Declined', COMPLETED: 'Done' } as const;

const when = (d: string) =>
  new Date(d).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// UK wall-clock value for <input type="datetime-local">.
const toLocalInput = (d: string) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(d))
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};

function AppointmentCard({ a, onDone }: { a: Appointment; onDone: () => void }) {
  const { portalFetch } = usePortalApi();
  const [mode, setMode] = useState<null | 'CONFIRM' | 'RESCHEDULE' | 'DECLINE'>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(action: string, form?: FormData) {
    setBusy(true);
    setError(null);
    try {
      const local = form?.get('scheduledAt') as string | null;
      await portalFetch(`/appointments/${a.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          // Sent as typed (UK wall-clock time); the server converts it.
          scheduledAt: local || undefined,
          onlineLink: (form?.get('onlineLink') as string) || undefined,
          note: (form?.get('note') as string) || undefined,
        }),
      });
      setMode(null);
      onDone();
    } catch {
      setError('Could not save. Please check and try again.');
    } finally {
      setBusy(false);
    }
  }

  const open = a.status === 'REQUESTED' || a.status === 'CONFIRMED';
  return (
    <Card>
      <CardBody className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-semibold text-midnight">{when(a.scheduledAt)}</p>
            <p className="text-[15px] text-ink">
              {a.guestName} · {a.mode === 'ONLINE' ? 'Online' : 'In person'}
            </p>
            <p className="text-[14px] text-ink-soft">
              {a.guestEmail}
              {a.guestPhone ? ` · ${a.guestPhone}` : ''}
            </p>
          </div>
          <Badge tone={TONE[a.status]}>{LABEL[a.status]}</Badge>
        </div>
        {a.reason && <p className="rounded-md bg-ivory px-3 py-2 text-[15px] text-ink">{a.reason}</p>}
        {a.teamsLink && <p className="text-[14px] text-ink-soft">Link: {a.teamsLink}</p>}

        {open && !mode && (
          <div className="flex flex-wrap gap-2">
            {a.status === 'REQUESTED' && <Button size="sm" onClick={() => setMode('CONFIRM')}>Confirm</Button>}
            <Button size="sm" intent="secondary" onClick={() => setMode('RESCHEDULE')}>{a.status === 'REQUESTED' ? 'Suggest another time' : 'Move'}</Button>
            <Button size="sm" intent="ghost" onClick={() => setMode('DECLINE')}>{a.status === 'REQUESTED' ? 'Decline' : 'Cancel'}</Button>
            {a.status === 'CONFIRMED' && new Date(a.scheduledAt) < new Date() && (
              <Button size="sm" intent="ghost" disabled={busy} onClick={() => send('COMPLETE')}>Mark done</Button>
            )}
          </div>
        )}

        {mode && (
          <form
            className="flex flex-col gap-3 rounded-xl border border-ivory-line p-4"
            onSubmit={(e) => {
              e.preventDefault();
              void send(mode, new FormData(e.currentTarget));
            }}
          >
            {mode === 'RESCHEDULE' && <Input name="scheduledAt" type="datetime-local" label="New date and time (UK)" required defaultValue={toLocalInput(a.scheduledAt)} />}
            {mode !== 'DECLINE' && a.mode === 'ONLINE' && <Input name="onlineLink" label="Online meeting link (Teams, Zoom...)" defaultValue={a.teamsLink ?? ''} />}
            <Textarea name="note" label={mode === 'DECLINE' ? 'Message to them (optional)' : 'Note to them (optional)'} rows={2} />
            {error && <p className="text-[14px] text-red-700">{error}</p>}
            <div className="flex gap-2">
              <Button size="sm" type="submit" disabled={busy}>{mode === 'CONFIRM' ? 'Confirm and email them' : mode === 'RESCHEDULE' ? 'Send new time' : 'Decline and email them'}</Button>
              <Button size="sm" type="button" intent="ghost" onClick={() => setMode(null)}>Back</Button>
            </div>
          </form>
        )}
      </CardBody>
    </Card>
  );
}

function AvailabilityEditor() {
  const { portalFetch } = usePortalApi();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    portalFetch<Row[]>('/appointments/availability').then((r) =>
      setRows(r.map(({ dayOfWeek, startTime, endTime, slotDurationMinutes, bufferMinutes }) => ({ dayOfWeek, startTime, endTime, slotDurationMinutes, bufferMinutes }))),
    );
  }, [portalFetch]);

  if (!rows) return null;
  const update = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  async function save() {
    setMsg(null);
    try {
      await portalFetch('/appointments/availability', { method: 'PUT', body: JSON.stringify({ rows }) });
      setMsg('Saved. New bookings use these times.');
    } catch {
      setMsg('Could not save. Check each period ends after it starts.');
    }
  }

  const field = 'rounded-lg border border-ivory-line bg-white px-2 py-1.5 text-[15px]';
  return (
    <Card>
      <CardBody className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-semibold text-ink">When people can book</h2>
        {rows.map((r, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2 text-[15px]">
            <select className={field} value={r.dayOfWeek} onChange={(e) => update(i, { dayOfWeek: Number(e.target.value) })}>
              {DAYS.map((d, n) => <option key={d} value={n}>{d}</option>)}
            </select>
            <input className={field} type="time" value={r.startTime} onChange={(e) => update(i, { startTime: e.target.value })} />
            to
            <input className={field} type="time" value={r.endTime} onChange={(e) => update(i, { endTime: e.target.value })} />
            <select className={field} value={r.slotDurationMinutes} onChange={(e) => update(i, { slotDurationMinutes: Number(e.target.value) })}>
              {[30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min slots</option>)}
            </select>
            <select className={field} value={r.bufferMinutes} onChange={(e) => update(i, { bufferMinutes: Number(e.target.value) })}>
              {[0, 15, 30].map((m) => <option key={m} value={m}>{m} min gap</option>)}
            </select>
            <button type="button" className="text-[14px] font-medium text-red-700 hover:underline" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" intent="secondary" onClick={() => setRows([...rows, { dayOfWeek: 2, startTime: '10:00', endTime: '16:00', slotDurationMinutes: 60, bufferMinutes: 15 }])}>Add a period</Button>
          <Button size="sm" onClick={save}>Save times</Button>
          {msg && <span className="text-[14px] text-ink-soft">{msg}</span>}
        </div>
      </CardBody>
    </Card>
  );
}

export default function AdminAppointmentsPage() {
  const { portalFetch } = usePortalApi();
  const [items, setItems] = useState<Appointment[] | null>(null);

  const load = useCallback(() => {
    portalFetch<Appointment[]>('/appointments').then(setItems);
  }, [portalFetch]);
  useEffect(load, [load]);

  const waiting = items?.filter((a) => a.status === 'REQUESTED') ?? [];
  const rest = items?.filter((a) => a.status !== 'REQUESTED') ?? [];

  return (
    <Container className="flex flex-col gap-8 py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Appointments</h1>
      {!items ? (
        <Spinner label="Loading appointments" />
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="font-display text-lg font-semibold text-ink">Waiting for a reply ({waiting.length})</h2>
            {waiting.length ? waiting.map((a) => <AppointmentCard key={a.id} a={a} onDone={load} />) : <EmptyState icon={<CalendarDays className="h-8 w-8 text-ink-faint" />} title="No requests waiting" />}
          </section>
          {rest.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display text-lg font-semibold text-ink">Upcoming and recent</h2>
              {rest.map((a) => <AppointmentCard key={a.id} a={a} onDone={load} />)}
            </section>
          )}
        </>
      )}
      <AvailabilityEditor />
    </Container>
  );
}
