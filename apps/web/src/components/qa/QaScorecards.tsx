'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Award } from 'lucide-react';
import { Card, CardBody, Container, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { cn } from '@/lib/utils';

export interface Measure { key: string; label: string; auto: number | null; score: number | null; adjusted: boolean; basis: string }
export interface Card_ { team: { id: string; name: string }; month: string; services: number; measures: Measure[]; overall: number | null; rating: string; comment: string | null; hodResponse: string | null; publishedAt: string | null }
interface Church { services: number; avgStartDelay: number | null; avgEndOverrun: number | null; serviceDelivery: number | null; feedback: { responses: number; overall: number | null; averages: Record<string, number | null> } }
interface Data { officer: boolean; month: string; cards: Card_[]; church: Church | null }

export const monthLabel = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
export const shiftMonth = (m: string, by: number) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + by, 15));
  return d.toISOString().slice(0, 7);
};
export function scoreTone(s: number | null) {
  if (s === null) return 'text-ink-soft';
  if (s >= 4.5) return 'text-green-700';
  if (s >= 3.5) return 'text-navy';
  if (s >= 2.5) return 'text-gold-700';
  return 'text-red-700';
}
export function ScoreDots({ score }: { score: number | null }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={score === null ? 'not scored' : `${score} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <span key={i} className={cn('h-2.5 w-2.5 rounded-full', score !== null && score >= i - 0.25 ? 'bg-brass' : 'bg-ink/15')} />)}
    </span>
  );
}

const FB: Record<string, string> = { welcome: 'Welcome', worship: 'Worship', sound: 'Sound', cleanliness: 'Cleanliness', timing: 'Timing' };

// Monthly excellence: one scorecard per department (five measures, 1-5) and the church-wide picture.
export function QaScorecards({ month: initial }: { month?: string }) {
  const { portalFetch } = usePortalApi();
  const [month, setMonth] = useState(initial || new Date().toISOString().slice(0, 7));
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setD(null);
    portalFetch<Data>(`/qa/scorecards?month=${month}`).then(setD).catch((e) => setError(e instanceof ApiError && e.detail ? e.detail : 'Could not load scorecards.'));
  }, [portalFetch, month]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <Container className="flex flex-col gap-5 py-8">
      <Link href="/portal/qa" className="flex items-center gap-1.5 text-[15px] text-ink-soft hover:text-navy"><ArrowLeft className="h-4 w-4" aria-hidden /> Service checks</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-semibold text-ink"><Award className="h-6 w-6 text-brass" aria-hidden /> Excellence scorecards</h1>
          <p className="mt-1 text-[15px] text-ink-soft">Every department starts each month on 5/5 for all five measures and keeps it unless checks are missed or late, people arrive late, items aren&apos;t done or the congregation rates them lower.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} className="rounded-full border border-ink/15 bg-white px-3 py-1.5" aria-label="Previous month">‹</button>
          <span className="min-w-[140px] text-center font-medium">{monthLabel(month)}</span>
          <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} className="rounded-full border border-ink/15 bg-white px-3 py-1.5" aria-label="Next month">›</button>
        </div>
      </div>
      {error && <p className="text-red-700">{error}</p>}
      {!d && !error && <Spinner />}

      {d?.church && (
        <div className="grid gap-3 sm:grid-cols-4">
          <Tile label="Service delivery" value={d.church.serviceDelivery} sub={d.church.avgStartDelay === null ? 'Running order not recorded yet' : `Started ${d.church.avgStartDelay <= 0 ? 'on time' : `${d.church.avgStartDelay} min late`} on average`} />
          <Tile label="Congregation rating" value={d.church.feedback.overall} sub={`${d.church.feedback.responses} responses`} />
          <div className="rounded-xl border border-ink/10 bg-white p-4 sm:col-span-2">
            <p className="text-[15px] font-medium text-ink">What the congregation said</p>
            <div className="mt-2 grid grid-cols-5 gap-2 text-center text-sm">
              {Object.entries(FB).map(([k, l]) => (
                <div key={k}><p className={cn('font-display text-xl font-semibold', scoreTone(d.church!.feedback.averages[k]))}>{d.church!.feedback.averages[k] ?? '–'}</p><p className="text-ink-soft">{l}</p></div>
              ))}
            </div>
          </div>
        </div>
      )}

      {d && !d.cards.length && <Card><CardBody className="text-[15px] text-ink-soft">{d.officer ? 'No departments with checklists yet.' : 'Your department\'s scorecard for this month has not been shared yet.'}</CardBody></Card>}
      {d && d.cards.length > 0 && (
        <Card>
          <CardBody className="overflow-x-auto p-0">
            <table className="w-full min-w-[720px] text-left text-[15px]">
              <thead className="text-sm text-ink-soft">
                <tr><th className="px-4 py-3">Department</th>{d.cards[0].measures.map((m) => <th key={m.key} className="pr-3">{m.label.split(' and ')[0]}</th>)}<th className="pr-3">Overall</th><th className="pr-4">Shared</th></tr>
              </thead>
              <tbody className="divide-y divide-ink/5">
                {d.cards.map((c) => (
                  <tr key={c.team.id} className="hover:bg-ink/[.02]">
                    <td className="px-4 py-3"><Link href={`/portal/qa/scorecards/${c.team.id}?month=${month}`} className="font-medium text-navy hover:underline">{c.team.name}</Link></td>
                    {c.measures.map((m) => <td key={m.key} className={cn('pr-3 font-medium', scoreTone(m.score))}>{m.score ?? '–'}{m.adjusted && <span className="text-xs text-ink-soft">*</span>}</td>)}
                    <td className="pr-3"><span className={cn('font-display text-lg font-semibold', scoreTone(c.overall))}>{c.overall ?? '–'}</span> <span className="text-sm text-ink-soft">{c.rating}</span></td>
                    <td className="pr-4 text-sm text-ink-soft">{c.publishedAt ? 'Yes' : 'Not yet'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardBody>
        </Card>
      )}
      {d?.officer && <p className="text-sm text-ink-soft">* adjusted by the QA unit. Open a department to add the teamwork score and comments, then share it with the head of department.</p>}
    </Container>
  );
}

function Tile({ label, value, sub }: { label: string; value: number | null; sub: string }) {
  return (
    <div className="rounded-xl border border-ink/10 bg-white p-4">
      <p className={cn('font-display text-3xl font-semibold', scoreTone(value))}>{value ?? '–'}<span className="text-base text-ink-soft">/5</span></p>
      <p className="text-[15px] font-medium text-ink">{label}</p>
      <p className="text-sm text-ink-soft">{sub}</p>
    </div>
  );
}
