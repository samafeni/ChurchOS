'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CalendarPlus, ChevronRight, ListOrdered, Send } from 'lucide-react';
import { Badge, Button, Card, CardBody, Container, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { useRouter } from 'next/navigation';
import { dayLabel } from './qa-ui';

interface Svc { id: string; kind: 'SUNDAY' | 'MIDWEEK' | 'EVENT' | 'NIGHT'; name: string; startsAt: string; endsAt: string; manual: boolean; parts: number; orderSentAt: string | null }
interface Data { canEdit: boolean; services: Svc[]; specialEvents: { id: string; name: string }[] }

const ukDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: '2-digit' });

// Choose a service to plan its order of service, or add a special event.
export function QaOrderList() {
  const { portalFetch } = usePortalApi();
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', templateId: '', date: '', time: '19:00', hours: 2, mins: 0 });
  const [msg, setMsg] = useState<string | null>(null);
  const [showPast, setShowPast] = useState(false);

  const load = useCallback(() => {
    portalFetch<Data>('/qa/order/services').then(setData).catch((e) => setError(e instanceof ApiError && e.detail ? e.detail : 'Could not load.'));
  }, [portalFetch]);
  useEffect(() => {
    load();
  }, [load]);

  async function add() {
    setMsg(null);
    try {
      const r = await portalFetch<{ id: string }>('/qa/order/services', {
        method: 'POST',
        body: JSON.stringify({ name: form.name, templateId: form.templateId || null, date: form.date, time: form.time, minutes: Number(form.hours) * 60 + Number(form.mins) }),
      });
      router.push(`/portal/qa/order/${r.id}`);
    } catch (e) {
      setMsg(e instanceof ApiError && e.detail ? e.detail : 'Could not add the event.');
    }
  }

  if (error) return <Container className="py-8"><p className="text-red-700">{error}</p></Container>;
  if (!data) return <Container className="py-8"><Spinner /></Container>;
  const now = Date.now();
  const upcoming = data.services.filter((s) => new Date(s.endsAt).getTime() >= now - 12 * 3600_000);
  const past = data.services.filter((s) => new Date(s.endsAt).getTime() < now - 12 * 3600_000).reverse();

  const row = (s: Svc) => (
    <li key={s.id}>
      <Link href={`/portal/qa/order/${s.id}`} className="flex flex-wrap items-center gap-3 py-3 hover:bg-ink/[.02]">
        <ListOrdered className="h-5 w-5 shrink-0 text-navy" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-ink">{s.name}</span>
          <span className="block text-sm text-ink-soft">{dayLabel(s.startsAt)}{s.parts ? ` · ${s.parts} parts` : ''}</span>
        </span>
        {s.orderSentAt ? <Badge tone="green"><Send className="h-3.5 w-3.5" aria-hidden /> Sent {ukDate(s.orderSentAt)}</Badge> : s.kind === 'EVENT' ? <Badge tone="gold">Special event</Badge> : null}
        <ChevronRight className="h-4 w-4 text-ink-faint" aria-hidden />
      </Link>
    </li>
  );

  return (
    <Container className="flex max-w-3xl flex-col gap-5 py-8">
      <Link href="/portal/qa" className="flex items-center gap-1.5 text-[15px] text-ink-soft hover:text-navy"><ArrowLeft className="h-4 w-4" aria-hidden /> Service checks</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Order of service</h1>
          <p className="mt-1 text-[15px] text-ink-soft">Choose a service to plan its parts and who takes each one, then send it to everyone taking part.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/portal/qa/programme" className="inline-flex h-9 items-center rounded-full border border-midnight/20 bg-white px-4 text-[15px] font-semibold text-midnight hover:border-midnight/40">Templates</Link>
          {data.canEdit && !adding && <Button type="button" size="sm" onClick={() => setAdding(true)}><CalendarPlus className="h-4 w-4" aria-hidden /> Add special event</Button>}
        </div>
      </div>

      {adding && (
        <Card>
          <CardBody className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[15px] font-medium text-ink sm:col-span-2">
              Name of the event
              <input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Crossover Service 2026" className="h-11 rounded-lg border border-ink/15 px-3 font-normal" />
            </label>
            <label className="flex flex-col gap-1 text-[15px] font-medium text-ink sm:col-span-2">
              Start from
              <select value={form.templateId} onChange={(e) => setForm({ ...form, templateId: e.target.value })} className="h-11 rounded-lg border border-ink/15 bg-white px-3 font-normal">
                <option value="">Special events (general)</option>
                {data.specialEvents.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[15px] font-medium text-ink">
              Day
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="h-11 rounded-lg border border-ink/15 px-3 font-normal" />
            </label>
            <label className="flex flex-col gap-1 text-[15px] font-medium text-ink">
              Starts at
              <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} className="h-11 rounded-lg border border-ink/15 px-3 font-normal" />
            </label>
            <div className="flex items-end gap-2 sm:col-span-2">
              <label className="flex flex-col gap-1 text-[15px] font-medium text-ink">
                Length
                <span className="flex items-center gap-2 font-normal">
                  <input type="number" min={0} max={24} value={form.hours} onChange={(e) => setForm({ ...form, hours: Number(e.target.value) })} className="h-11 w-20 rounded-lg border border-ink/15 px-3" aria-label="Hours" /> h
                  <input type="number" min={0} max={59} step={5} value={form.mins} onChange={(e) => setForm({ ...form, mins: Number(e.target.value) })} className="h-11 w-20 rounded-lg border border-ink/15 px-3" aria-label="Minutes" /> min
                </span>
              </label>
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="button" onClick={add} disabled={!form.name.trim() || !form.date}>Add and plan it</Button>
              <Button type="button" intent="ghost" onClick={() => setAdding(false)}>Cancel</Button>
            </div>
            {msg && <p className="text-[15px] text-red-700 sm:col-span-2">{msg}</p>}
            <p className="text-sm text-ink-soft sm:col-span-2">Published events from the Events page are listed here already. Add one here only if it isn&apos;t.</p>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody>
          <h2 className="font-display text-lg font-semibold text-ink">Coming up</h2>
          {upcoming.length ? <ul className="divide-y divide-ink/5">{upcoming.map(row)}</ul> : <p className="py-3 text-[15px] text-ink-soft">No services in the next two months.</p>}
        </CardBody>
      </Card>
      {past.length > 0 && (
        <Card>
          <CardBody>
            <button type="button" onClick={() => setShowPast(!showPast)} className="font-display text-lg font-semibold text-ink">{showPast ? 'Hide' : 'Show'} the last two weeks ({past.length})</button>
            {showPast && <ul className="divide-y divide-ink/5">{past.map(row)}</ul>}
          </CardBody>
        </Card>
      )}
    </Container>
  );
}
