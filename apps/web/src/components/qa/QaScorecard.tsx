'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button, Card, CardBody, Container, Spinner, Textarea } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { cn } from '@/lib/utils';
import { formatDmy } from '@/lib/format';
import { Card_, monthLabel, ScoreDots, scoreTone } from './QaScorecards';

type Data = Card_ & { officer: boolean; canEdit: boolean };

// One department's monthly scorecard: how each measure was worked out, the
// QA unit's adjustments and comments, and the head of department's reply.
export function QaScorecard({ teamId, month }: { teamId: string; month: string }) {
  const { portalFetch } = usePortalApi();
  const [d, setD] = useState<Data | null>(null);
  const [over, setOver] = useState<Record<string, number | null>>({});
  const [comment, setComment] = useState('');
  const [reply, setReply] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    portalFetch<Data>(`/qa/scorecards/${teamId}?month=${month}`)
      .then((x) => {
        setD(x);
        setOver(Object.fromEntries(x.measures.filter((m) => m.adjusted).map((m) => [m.key, m.score])));
        setComment(x.comment ?? '');
        setReply(x.hodResponse ?? '');
      })
      .catch((e) => setError(e instanceof ApiError && e.detail ? e.detail : 'Could not load this scorecard.'));
  }, [portalFetch, teamId, month]);
  useEffect(() => {
    load();
  }, [load]);

  async function save(publish: boolean) {
    setBusy(true);
    setMsg(null);
    try {
      await portalFetch(`/qa/scorecards/${teamId}?month=${month}`, { method: 'PUT', body: JSON.stringify({ overrides: over, comment, publish }) });
      setMsg({ ok: true, text: publish ? 'Shared with the head of department.' : 'Saved.' });
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError && err.detail ? err.detail : 'Could not save.' });
    } finally {
      setBusy(false);
    }
  }

  async function sendReply() {
    setBusy(true);
    try {
      await portalFetch(`/qa/scorecards/${teamId}/reply?month=${month}`, { method: 'POST', body: JSON.stringify({ text: reply }) });
      setMsg({ ok: true, text: 'Reply sent to the QA unit.' });
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError && err.detail ? err.detail : 'Could not send.' });
    } finally {
      setBusy(false);
    }
  }

  if (error) return <Container className="py-8"><p className="text-red-700">{error}</p></Container>;
  if (!d) return <Container className="py-8"><Spinner /></Container>;

  return (
    <Container className="flex max-w-3xl flex-col gap-5 py-8">
      <Link href={d.officer ? `/portal/qa/scorecards?month=${month}` : '/portal/qa'} className="flex items-center gap-1.5 text-[15px] text-ink-soft hover:text-navy"><ArrowLeft className="h-4 w-4" aria-hidden /> {d.officer ? 'All scorecards' : 'Service checks'}</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">{d.team.name}</h1>
          <p className="text-[15px] text-ink-soft">{monthLabel(month)} scorecard · {d.services} service{d.services === 1 ? '' : 's'}{d.publishedAt ? ` · shared ${formatDmy(d.publishedAt)}` : ' · not shared yet'}</p>
        </div>
        <div className="text-right">
          <p className={cn('font-display text-4xl font-semibold', scoreTone(d.overall))}>{d.overall ?? '–'}<span className="text-lg text-ink-soft">/5</span></p>
          <p className="font-medium text-ink">{d.rating}</p>
        </div>
      </div>

      <Card>
        <CardBody className="flex flex-col divide-y divide-ink/5 p-0">
          {d.measures.map((m) => (
            <div key={m.key} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">{m.label}</p>
                <p className="text-sm text-ink-soft">{m.basis}{m.adjusted && m.auto !== null ? ` · worked out ${m.auto}, adjusted by QA` : ''}</p>
              </div>
              <ScoreDots score={m.score} />
              {d.canEdit ? (
                <select
                  value={over[m.key] ?? ''}
                  onChange={(e) => setOver({ ...over, [m.key]: e.target.value ? Number(e.target.value) : null })}
                  className="h-10 rounded-lg border border-ink/15 bg-white px-2 text-[15px]"
                  aria-label={`${m.label} score`}
                >
                  <option value="">{m.auto === null ? 'Score…' : `Auto (${m.auto})`}</option>
                  {[5, 4, 3, 2, 1].map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              ) : (
                <span className={cn('w-10 text-right font-display text-xl font-semibold', scoreTone(m.score))}>{m.score ?? '–'}</span>
              )}
            </div>
          ))}
        </CardBody>
      </Card>

      {d.canEdit ? (
        <Card>
          <CardBody className="flex flex-col gap-3">
            <Textarea label="Comments for the department (what went well, what to improve)" value={comment} onChange={(e) => setComment(e.target.value)} rows={4} />
            <div className="flex flex-wrap gap-3">
              <Button type="button" intent="secondary" onClick={() => save(false)} disabled={busy}>Save</Button>
              <Button type="button" onClick={() => save(true)} disabled={busy}>{d.publishedAt ? 'Save and update' : 'Share with the head of department'}</Button>
            </div>
          </CardBody>
        </Card>
      ) : (
        d.comment && <Card><CardBody><p className="text-sm font-semibold uppercase tracking-wide text-brass-dark">From the QA unit</p><p className="mt-1 whitespace-pre-line text-[15px] text-ink">{d.comment}</p></CardBody></Card>
      )}

      {(d.hodResponse || (!d.officer && d.publishedAt)) && (
        <Card>
          <CardBody className="flex flex-col gap-3">
            <p className="text-sm font-semibold uppercase tracking-wide text-brass-dark">Head of department&apos;s reply</p>
            {d.officer ? (
              <p className="whitespace-pre-line text-[15px] text-ink">{d.hodResponse}</p>
            ) : (
              <>
                <Textarea label="Your reply (plans, needs, thanks)" value={reply} onChange={(e) => setReply(e.target.value)} rows={3} />
                <div><Button type="button" onClick={sendReply} disabled={busy}>Send reply</Button></div>
              </>
            )}
          </CardBody>
        </Card>
      )}
      {msg && <p className={`text-[15px] ${msg.ok ? 'text-green-700' : 'text-red-700'}`} role="status">{msg.text}</p>}
    </Container>
  );
}
