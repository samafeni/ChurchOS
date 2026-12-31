'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Check, Minus, ShieldCheck, Star, X } from 'lucide-react';
import { Button, Card, CardBody, Container, Spinner, Textarea } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { cn } from '@/lib/utils';
import { dayLabel, hhmm, QaServiceRow, RoundState, roundLabel, StateBadge } from './qa-ui';

type Status = 'PASS' | 'FAIL' | 'NA';
interface Item { id: string; label: string; kind?: 'CHECK' | 'YESNO'; flagOn?: boolean; urgent?: boolean }
interface Result { itemId: string; status: Status; answer: boolean | null; rating: number | null; note: string | null; qaFailed: boolean }
interface Form {
  service: QaServiceRow;
  checklist: { id: string; name: string; team: string | null; rated: boolean; items: Item[] };
  round: { round: number; opensAt: string; dueAt: string };
  state: RoundState;
  run: { id: string; submittedAt: string; notes: string | null; verifiedAt: string | null; results: Result[] } | null;
  officer: boolean;
}
type Answer = { status: Status | null; answer: boolean | null; rating: number | null; note: string };

const OPTIONS: { value: Status; label: string; icon: typeof Check; on: string }[] = [
  { value: 'PASS', label: 'Done', icon: Check, on: 'border-green-600 bg-green-50 text-green-800' },
  { value: 'FAIL', label: 'Not done', icon: X, on: 'border-red-600 bg-red-50 text-red-800' },
  { value: 'NA', label: 'N/A', icon: Minus, on: 'border-ink/40 bg-ink/5 text-ink' },
];

export function QaCheckForm({ serviceId, checklistId, round }: { serviceId: string; checklistId: string; round: number }) {
  const { portalFetch } = usePortalApi();
  const [form, setForm] = useState<Form | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [qaFails, setQaFails] = useState<string[]>([]);
  const [qaNote, setQaNote] = useState('');

  const load = useCallback(async () => {
    try {
      const f = await portalFetch<Form>(`/qa/check/${serviceId}/${checklistId}?round=${round}`);
      setForm(f);
      const a: Record<string, Answer> = {};
      for (const i of f.checklist.items) {
        const r = f.run?.results.find((x) => x.itemId === i.id);
        a[i.id] = { status: r?.status ?? null, answer: r?.answer ?? null, rating: r?.rating ?? null, note: r?.note ?? '' };
      }
      setAnswers(a);
      setNotes(f.run?.notes ?? '');
    } catch (err) {
      setLoadError(err instanceof ApiError && err.detail ? err.detail : 'Could not open this check.');
    }
  }, [portalFetch, serviceId, checklistId, round]);
  useEffect(() => {
    load();
  }, [load]);

  const set = (id: string, patch: Partial<Answer>) => setAnswers((a) => ({ ...a, [id]: { ...a[id], ...patch } }));

  async function submit() {
    if (!form) return;
    setMsg(null);
    setBusy(true);
    try {
      const results = form.checklist.items.map((i) => ({ itemId: i.id, status: answers[i.id]?.status, answer: answers[i.id]?.answer, rating: answers[i.id]?.rating, note: answers[i.id]?.note || null }));
      const r = await portalFetch<{ onTime: boolean; issues: number }>(`/qa/check/${serviceId}/${checklistId}`, { method: 'PUT', body: JSON.stringify({ round, results, notes }) });
      setMsg({ ok: true, text: `Saved${r.onTime ? ' on time' : ' (after the due time)'}.${r.issues ? ` ${r.issues} item${r.issues === 1 ? '' : 's'} sent to the QA unit to fix.` : ''}` });
      await load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError && err.detail ? err.detail : 'Could not save. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (!form?.run) return;
    setBusy(true);
    try {
      await portalFetch(`/qa/runs/${form.run.id}/verify`, { method: 'POST', body: JSON.stringify({ failedItemIds: qaFails, note: qaNote }) });
      setMsg({ ok: true, text: qaFails.length ? `Verified. ${qaFails.length} item${qaFails.length === 1 ? '' : 's'} added to issues.` : 'Verified.' });
      await load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError && err.detail ? err.detail : 'Could not verify.' });
    } finally {
      setBusy(false);
    }
  }

  if (loadError) return <Container className="py-8"><p className="text-red-700">{loadError}</p></Container>;
  if (!form) return <Container className="py-8"><Spinner /></Container>;

  const locked = Boolean(form.run?.verifiedAt);
  const notOpen = form.state === 'upcoming';
  const needsNote = (i: Item) => i.kind === 'YESNO' && answers[i.id]?.answer !== null && answers[i.id]?.answer === (i.flagOn ?? true);
  const answered = form.checklist.items.filter((i) =>
    i.kind === 'YESNO' ? answers[i.id]?.answer !== null && answers[i.id]?.answer !== undefined && (!needsNote(i) || answers[i.id].note.trim())
      : answers[i.id]?.status && (!form.checklist.rated || answers[i.id].status === 'NA' || answers[i.id].rating),
  ).length;

  return (
    <Container className="flex max-w-3xl flex-col gap-5 py-8">
      <Link href="/portal/qa" className="flex items-center gap-1.5 text-[15px] text-ink-soft hover:text-navy"><ArrowLeft className="h-4 w-4" aria-hidden /> Service checks</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">{form.checklist.name}{form.round.round > 0 ? ` · ${roundLabel(form.round.round)}` : ''}</h1>
          <p className="mt-1 text-[15px] text-ink-soft">
            {form.service.name}, {dayLabel(form.service.startsAt)}{form.checklist.team ? ` · ${form.checklist.team}` : ''}
          </p>
          <p className="text-[15px] text-ink-soft">Opens {hhmm(form.round.opensAt)} · due by <strong className="text-ink">{hhmm(form.round.dueAt)}</strong></p>
        </div>
        <StateBadge state={form.state} />
      </div>

      {notOpen && <p className="rounded-lg bg-navy-50 px-4 py-3 text-[15px] text-navy-700">This check opens at {hhmm(form.round.opensAt)}. You can look through the list now.</p>}
      {form.state === 'overdue' && !locked && (
        <p className="rounded-lg bg-gold-50 px-4 py-3 text-[15px] text-gold-700">
          {new Date(form.service.endsAt) < new Date() ? 'The service is over, but you can still fill this in for up to 7 days afterwards.' : 'This check is past its due time, but you can still fill it in.'} It will show as done late.
        </p>
      )}

      <Card>
        <CardBody className="flex flex-col divide-y divide-ink/5 p-0">
          {form.checklist.items.map((item, n) => {
            const a = answers[item.id] ?? { status: null, answer: null, rating: null, note: '' };
            const isQ = item.kind === 'YESNO';
            const flagged = isQ && a.answer !== null && a.answer === (item.flagOn ?? true);
            const qaFailed = form.run?.results.find((r) => r.itemId === item.id)?.qaFailed;
            return (
              <div key={item.id} className="flex flex-col gap-3 p-4">
                <p className="font-medium text-ink">
                  <span className="mr-2 text-ink-soft">{n + 1}.</span>
                  {item.label}
                  {qaFailed && <span className="ml-2 text-sm font-semibold text-red-700">QA: not done</span>}
                </p>
                {isQ ? (
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={item.label}>
                    {([true, false] as const).map((v) => (
                      <button
                        key={String(v)}
                        type="button"
                        role="radio"
                        aria-checked={a.answer === v}
                        disabled={locked || notOpen}
                        onClick={() => set(item.id, { answer: v })}
                        className={cn('flex h-11 min-w-[96px] items-center justify-center rounded-full border px-4 text-[15px] font-semibold transition disabled:opacity-60', a.answer === v ? (v === (item.flagOn ?? true) ? 'border-gold-700 bg-gold-50 text-gold-700' : 'border-green-600 bg-green-50 text-green-800') : 'border-ink/15 bg-white text-ink-soft hover:border-ink/30')}
                      >
                        {v ? 'Yes' : 'No'}
                      </button>
                    ))}
                    {item.urgent && <span className="self-center text-sm text-ink-soft">A pastor is told straight away</span>}
                  </div>
                ) : (
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={item.label}>
                  {OPTIONS.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      role="radio"
                      aria-checked={a.status === o.value}
                      disabled={locked || notOpen}
                      onClick={() => set(item.id, { status: o.value, rating: o.value === 'NA' ? null : a.rating })}
                      className={cn('flex h-11 min-w-[96px] items-center justify-center gap-1.5 rounded-full border px-4 text-[15px] font-semibold transition disabled:opacity-60', a.status === o.value ? o.on : 'border-ink/15 bg-white text-ink-soft hover:border-ink/30')}
                    >
                      <o.icon className="h-4 w-4" aria-hidden /> {o.label}
                    </button>
                  ))}
                </div>
                )}
                {!isQ && form.checklist.rated && a.status && a.status !== 'NA' && (
                  <div className="flex items-center gap-1" aria-label="Score from 1 to 5">
                    <span className="mr-2 text-sm text-ink-soft">Score</span>
                    {[1, 2, 3, 4, 5].map((v) => (
                      <button key={v} type="button" disabled={locked} onClick={() => set(item.id, { rating: v })} aria-label={`${v} out of 5`} className="p-1">
                        <Star className={cn('h-7 w-7', (a.rating ?? 0) >= v ? 'fill-brass text-brass' : 'text-ink/25')} aria-hidden />
                      </button>
                    ))}
                    {a.rating !== null && a.rating <= 3 && <span className="ml-2 text-sm text-gold-700">3 or less goes to the issues list</span>}
                  </div>
                )}
                {(flagged || (!isQ && (a.status === 'FAIL' || (a.rating !== null && a.rating <= 3))) || a.note) && (
                  <input
                    value={a.note}
                    disabled={locked}
                    onChange={(e) => set(item.id, { note: e.target.value })}
                    placeholder={flagged ? 'Please tell us more (required)' : "What's wrong, or what's needed?"}
                    className="h-11 rounded-lg border border-ink/15 px-3 text-[15px]"
                  />
                )}
              </div>
            );
          })}
        </CardBody>
      </Card>

      <Textarea label="Anything else (optional)" value={notes} disabled={locked} onChange={(e) => setNotes(e.target.value)} rows={3} />

      {!locked && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={submit} disabled={busy || notOpen || answered < form.checklist.items.length}>
            {busy ? 'Saving…' : form.run ? 'Save changes' : 'Submit checklist'}
          </Button>
          <span className="text-[15px] text-ink-soft">{answered} of {form.checklist.items.length} answered</span>
        </div>
      )}
      {msg && <p className={`text-[15px] ${msg.ok ? 'text-green-700' : 'text-red-700'}`} role="status">{msg.text}</p>}

      {form.officer && form.run && !locked && (
        <Card>
          <CardBody className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><ShieldCheck className="h-5 w-5" aria-hidden /> QA verification</h2>
            <p className="text-[15px] text-ink-soft">Walk round and confirm. Tick anything you found was not actually done; it goes on the issues list.</p>
            {form.checklist.items.filter((i) => i.kind !== 'YESNO').map((i) => (
              <label key={i.id} className="flex items-center gap-2 text-[15px]">
                <input type="checkbox" className="h-5 w-5" checked={qaFails.includes(i.id)} onChange={(e) => setQaFails((f) => (e.target.checked ? [...f, i.id] : f.filter((x) => x !== i.id)))} />
                {i.label}
              </label>
            ))}
            <input value={qaNote} onChange={(e) => setQaNote(e.target.value)} placeholder="QA note (optional)" className="h-11 rounded-lg border border-ink/15 px-3 text-[15px]" />
            <div><Button type="button" intent="secondary" onClick={verify} disabled={busy}>Verify this check</Button></div>
          </CardBody>
        </Card>
      )}
      {locked && <p className="text-[15px] text-green-700">Verified by QA. This check can no longer be changed.</p>}
    </Container>
  );
}
