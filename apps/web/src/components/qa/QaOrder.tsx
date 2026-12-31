'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Copy, Mail, MessageCircle, Send, Timer, Trash2 } from 'lucide-react';
import { Badge, Button, Card, CardBody, Container, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { cn } from '@/lib/utils';
import { dayLabel } from './qa-ui';
import { LeaderPicker, OrderEditor, Part, Row, Team, toParts, toRows } from './OrderEditor';

interface OrderPart extends Part { id: string; startsAt: string; endsAt: string; started: boolean; mine: boolean }
interface Order {
  officer: boolean;
  canEdit: boolean;
  service: { id: string; kind: string; name: string; startsAt: string; endsAt: string; manual: boolean; coordinatorPersonId: string | null; coordinatorName: string | null; orderTemplateId: string | null; orderSentAt: string | null };
  parts: OrderPart[];
  text: string;
  people: { id: string; name: string; parts: number; coordinator: boolean; email: boolean; whatsapp: boolean }[];
  whatsappOn: boolean;
  specialEvents: { id: string; name: string }[];
}

const ukTime = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: true });
const ukDay = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const ukHm = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
const roleOf = (p: Part) => p.roleLabel || (p.leaderTeamId ? 'Led by' : 'Leader');

/**
 * One service's order of service. The QA unit plans the parts and who takes
 * each, then sends it to everyone taking part; each person sees the whole
 * order with their own part marked.
 */
export function QaOrder({ serviceId }: { serviceId: string }) {
  const { portalFetch } = usePortalApi();
  const router = useRouter();
  const [o, setO] = useState<Order | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [coord, setCoord] = useState<{ leaderName?: string | null; leaderPersonId?: string | null }>({});
  const [meta, setMeta] = useState({ name: '', date: '', time: '', minutes: 120 });
  const [teams, setTeams] = useState<Team[]>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tpl, setTpl] = useState('');

  const err = (e: unknown, fallback: string) => (e instanceof ApiError && e.detail ? e.detail : fallback);

  const take = useCallback((r: Order) => {
    setO(r);
    setRows(toRows(r.parts));
    setCoord({ leaderName: r.service.coordinatorName, leaderPersonId: r.service.coordinatorPersonId });
    setMeta({ name: r.service.name, date: ukDay(r.service.startsAt), time: ukHm(r.service.startsAt), minutes: Math.round((new Date(r.service.endsAt).getTime() - new Date(r.service.startsAt).getTime()) / 60000) });
    setDirty(false);
  }, []);

  useEffect(() => {
    portalFetch<Order>(`/qa/order/services/${serviceId}`).then((r) => {
      take(r);
      if (r.officer) portalFetch<Team[]>('/qa/order/teams').then(setTeams).catch(() => undefined);
    }).catch((e) => setError(err(e, 'Could not load the order of service.')));
  }, [portalFetch, serviceId, take]);

  const edit = (next: Row[]) => {
    setRows(next);
    setDirty(true);
  };
  const locked = useMemo(() => new Set((o?.parts ?? []).filter((p) => p.started).map((p) => p.id)), [o]);

  async function save() {
    setMsg(null);
    setBusy(true);
    try {
      const body = { ...(o!.service.manual ? meta : {}), coordinatorPersonId: coord.leaderPersonId ?? null, coordinatorName: coord.leaderName ?? null, parts: toParts(rows) };
      take(await portalFetch<Order>(`/qa/order/services/${serviceId}`, { method: 'PUT', body: JSON.stringify(body) }));
      setMsg({ ok: true, text: 'Saved.' });
      return true;
    } catch (e) {
      setMsg({ ok: false, text: err(e, 'Could not save.') });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function applyTemplate() {
    if (!tpl) return;
    if (!window.confirm('Replace this order of service with the template? Any changes made here will be lost.')) return;
    setBusy(true);
    try {
      take(await portalFetch<Order>(`/qa/order/services/${serviceId}/template`, { method: 'POST', body: JSON.stringify({ key: tpl }) }));
      setMsg({ ok: true, text: 'Template applied.' });
    } catch (e) {
      setMsg({ ok: false, text: err(e, 'Could not apply the template.') });
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    if (dirty && !(await save())) return;
    const n = o?.people.length ?? 0;
    if (!window.confirm(`${o?.service.orderSentAt ? 'Send the updated order of service again' : 'Send the order of service'} to ${n} ${n === 1 ? 'person' : 'people'}? Each gets the full order with their own part marked.`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await portalFetch<{ people: number; portal: number; email: number; whatsapp: number; whatsappOn: boolean; noContact: string[] }>(`/qa/order/services/${serviceId}/send`, { method: 'POST' });
      setMsg({
        ok: true,
        text: `Sent to ${r.people} ${r.people === 1 ? 'person' : 'people'}: ${r.portal} in the portal and app, ${r.email} by email${r.whatsappOn ? `, ${r.whatsapp} on WhatsApp` : ''}.${r.noContact.length ? ` No email or WhatsApp for: ${r.noContact.join(', ')}.` : ''}`,
      });
      take(await portalFetch<Order>(`/qa/order/services/${serviceId}`));
    } catch (e) {
      setMsg({ ok: false, text: err(e, 'Could not send.') });
    } finally {
      setBusy(false);
    }
  }

  async function removeEvent() {
    if (!window.confirm(`Remove "${o?.service.name}"?`)) return;
    try {
      await portalFetch(`/qa/order/services/${serviceId}`, { method: 'DELETE' });
      router.push('/portal/qa/order');
    } catch (e) {
      setMsg({ ok: false, text: err(e, 'Could not remove it.') });
    }
  }

  async function copy() {
    await navigator.clipboard?.writeText(o!.text);
    setMsg({ ok: true, text: 'Copied. Paste it into the WhatsApp group.' });
  }

  if (error) return <Container className="py-8"><p className="text-red-700">{error}</p></Container>;
  if (!o) return <Container className="py-8"><Spinner /></Container>;

  // People taking part (not the QA unit): the order with their own part marked.
  if (!o.officer) return <ParticipantView o={o} />;

  const startsAt = o.service.startsAt;
  return (
    <Container className="flex max-w-3xl flex-col gap-5 py-8">
      <Link href="/portal/qa/order" className="flex items-center gap-1.5 text-[15px] text-ink-soft hover:text-navy"><ArrowLeft className="h-4 w-4" aria-hidden /> Order of service</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">{o.service.name}</h1>
          <p className="mt-1 text-[15px] text-ink-soft">{dayLabel(o.service.startsAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {o.service.orderSentAt && <Badge tone="green"><Send className="h-3.5 w-3.5" aria-hidden /> Sent {new Date(o.service.orderSentAt).toLocaleString('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</Badge>}
          <Link href={`/portal/qa/running/${o.service.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-midnight/20 bg-white px-4 text-[15px] font-semibold text-midnight"><Timer className="h-4 w-4" aria-hidden /> Running order</Link>
        </div>
      </div>

      {o.canEdit && o.service.manual && (
        <Card>
          <CardBody className="grid gap-3 sm:grid-cols-4">
            <label className="flex flex-col gap-1 text-[15px] font-medium text-ink sm:col-span-4">
              Event name
              <input value={meta.name} onChange={(e) => { setMeta({ ...meta, name: e.target.value }); setDirty(true); }} className="h-11 rounded-lg border border-ink/15 px-3 font-normal" />
            </label>
            <label className="flex flex-col gap-1 text-[15px] font-medium text-ink sm:col-span-2">
              Day
              <input type="date" value={meta.date} onChange={(e) => { setMeta({ ...meta, date: e.target.value }); setDirty(true); }} className="h-11 rounded-lg border border-ink/15 px-3 font-normal" />
            </label>
            <label className="flex flex-col gap-1 text-[15px] font-medium text-ink">
              Starts
              <input type="time" value={meta.time} onChange={(e) => { setMeta({ ...meta, time: e.target.value }); setDirty(true); }} className="h-11 rounded-lg border border-ink/15 px-3 font-normal" />
            </label>
            <label className="flex flex-col gap-1 text-[15px] font-medium text-ink">
              Length (min)
              <input type="number" min={10} value={meta.minutes} onChange={(e) => { setMeta({ ...meta, minutes: Number(e.target.value) }); setDirty(true); }} className="h-11 rounded-lg border border-ink/15 px-3 font-normal" />
            </label>
            <div className="sm:col-span-4"><Button type="button" intent="ghost" size="sm" onClick={removeEvent}><Trash2 className="h-4 w-4" aria-hidden /> Remove this event</Button></div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-ink">Parts and who takes them</h2>
            {o.canEdit && !locked.size && (
              <div className="flex flex-wrap items-center gap-2">
                <select value={tpl} onChange={(e) => setTpl(e.target.value)} className="h-9 rounded-lg border border-ink/15 bg-white px-2 text-[15px]" aria-label="Start from a template">
                  <option value="">Start from a template…</option>
                  <option value="SUNDAY">Sunday service</option>
                  <option value="MIDWEEK">Midweek (Teams)</option>
                  <option value="EVENT">Special events (general)</option>
                  {o.specialEvents.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <Button type="button" intent="secondary" size="sm" onClick={applyTemplate} disabled={!tpl || busy}>Apply</Button>
              </div>
            )}
          </div>
          <OrderEditor rows={rows} onChange={edit} canEdit={o.canEdit} startsAt={startsAt} teams={teams} locked={locked} />
          {o.service.manual && dirty && <p className="text-sm text-ink-soft">Times update once you save.</p>}
          <div className="mt-2 flex flex-col gap-1">
            <span className="text-[15px] font-medium text-ink">Programme coordinator</span>
            <div className="max-w-md"><LeaderPicker value={coord} teams={[]} disabled={!o.canEdit} placeholder="Find a person, or type a name" onChange={(v) => { setCoord({ leaderName: v.leaderName, leaderPersonId: v.leaderPersonId }); setDirty(true); }} /></div>
          </div>
          {o.canEdit && (
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" onClick={save} disabled={busy || !dirty}>Save order of service</Button>
              {dirty && <span className="text-sm text-gold-700">Unsaved changes</span>}
            </div>
          )}
          {msg && <p className={cn('text-[15px]', msg.ok ? 'text-green-700' : 'text-red-700')}>{msg.text}</p>}
        </CardBody>
      </Card>

      <Card>
        <CardBody className="flex flex-col gap-3">
          <h2 className="font-display text-lg font-semibold text-ink">Send to everyone taking part</h2>
          <p className="text-[15px] text-ink-soft">
            Each person gets the full order of service with their own part marked: in the portal and church app, by email{o.whatsappOn ? ', and a short WhatsApp message about their part' : ''}. A department gets it for everyone in that department. Names typed in by hand are shown on the order but don&apos;t get a message.
          </p>
          {!o.whatsappOn && <p className="rounded-lg bg-ivory px-3 py-2 text-sm text-ink-soft">WhatsApp messages from the church number aren&apos;t switched on yet, so this goes by portal, app and email. Use &ldquo;Copy for WhatsApp&rdquo; below to post it in the group.</p>}
          {o.people.length ? (
            <ul className="flex flex-wrap gap-2">
              {o.people.map((p) => (
                <li key={p.id} className="flex items-center gap-1.5 rounded-full border border-ink/10 bg-white px-3 py-1 text-sm">
                  {p.name}
                  <span className="text-ink-faint">{p.coordinator ? 'coordinator' : `${p.parts} part${p.parts === 1 ? '' : 's'}`}</span>
                  {p.email && <Mail className="h-3.5 w-3.5 text-ink-faint" aria-label="email" />}
                  {o.whatsappOn && p.whatsapp && <MessageCircle className="h-3.5 w-3.5 text-ink-faint" aria-label="WhatsApp" />}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[15px] text-ink-soft">Nobody yet. Pick a person or a department for the parts{dirty ? ', then save' : ''}.</p>
          )}
          {dirty && o.people.length > 0 && <p className="text-sm text-ink-soft">Save first to update this list.</p>}
          {o.canEdit && (
            <div><Button type="button" intent="accent" onClick={send} disabled={busy || (!o.people.length && !dirty)}><Send className="h-4 w-4" aria-hidden /> {o.service.orderSentAt ? 'Send the update' : 'Send order of service'}</Button></div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardBody className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-ink">For the WhatsApp group</h2>
            <Button type="button" intent="secondary" size="sm" onClick={copy}><Copy className="h-4 w-4" aria-hidden /> Copy for WhatsApp</Button>
          </div>
          {dirty && <p className="text-sm text-gold-700">Save to update this text.</p>}
          <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap rounded-xl bg-ivory/60 p-4 font-sans text-[15px] leading-relaxed text-ink">{o.text}</pre>
        </CardBody>
      </Card>
    </Container>
  );
}

function ParticipantView({ o }: { o: Order }) {
  const mine = o.parts.filter((p) => p.mine);
  let section: string | null | undefined;
  return (
    <Container className="flex max-w-2xl flex-col gap-5 py-8">
      <div>
        <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-brass-dark">Order of service</p>
        <h1 className="font-display text-2xl font-semibold text-ink">{o.service.name}</h1>
        <p className="mt-1 text-[15px] text-ink-soft">{dayLabel(o.service.startsAt)}</p>
      </div>
      {mine.length > 0 && (
        <Card className="border-brass">
          <CardBody>
            <h2 className="font-display text-lg font-semibold text-ink">Your part</h2>
            <ul className="mt-2 flex flex-col gap-1">
              {mine.map((p) => <li key={p.id} className="text-[15px]"><strong>{p.label}</strong> · {ukTime(p.startsAt)} – {ukTime(p.endsAt)} ({p.minutes} min)</li>)}
            </ul>
          </CardBody>
        </Card>
      )}
      <Card>
        <CardBody className="flex flex-col">
          {o.parts.map((p) => {
            const heading = p.section && p.section !== section ? p.section : null;
            section = p.section;
            return (
              <div key={p.id}>
                {heading && <h3 className="mb-1 mt-4 border-b border-brass/40 pb-1 font-display text-lg font-semibold text-ink first:mt-0">{heading}</h3>}
                <div className={cn('rounded-lg px-3 py-2.5', p.mine && 'bg-brass/15 ring-1 ring-brass')}>
                  <p className="font-semibold text-ink">{p.label}{p.mine && <span className="ml-2 text-sm font-semibold text-brass-dark">Your part</span>}</p>
                  <p className="text-sm text-ink-soft">{ukTime(p.startsAt)} – {ukTime(p.endsAt)} ({p.minutes} minutes){p.leaderName ? ` · ${roleOf(p)}: ${p.leaderName}` : ''}</p>
                </div>
              </div>
            );
          })}
          {o.service.coordinatorName && <p className="mt-4 text-[15px] font-semibold text-ink">Programme Coordinator: {o.service.coordinatorName}</p>}
        </CardBody>
      </Card>
    </Container>
  );
}
