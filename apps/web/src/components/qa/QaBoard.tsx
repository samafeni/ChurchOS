'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Card, CardBody, Container, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { Anchor, dayLabel, hhmm, PHASES, phaseOf, QaServiceRow, RoundState, roundLabel, StateBadge } from './qa-ui';

interface Board {
  service: QaServiceRow;
  summary: { checks: number; readyOnTime: number; late: number; overdue: number; readinessPercent: number | null; afterService?: number; afterServiceDone?: number };
  checks: { checklistId: string; name: string; team: string | null; anchor?: Anchor; round: number; opensAt: string; dueAt: string; state: RoundState; submittedAt: string | null; submittedBy: string | null; items: number; passed: number; failed: number; score: number | null }[];
  arrivals: { total: number; departments: { teamId: string; team: string; members: number; onTime: number; late: number; notArrived: number; callAt: string }[] };
  issues: { id: string; title: string; note: string | null }[];
}

// Live readiness board for the QA unit on service day (refreshes every 30s).
export function QaBoard({ serviceId }: { serviceId: string }) {
  const { portalFetch } = usePortalApi();
  const [b, setB] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    portalFetch<Board>(`/qa/board/${serviceId}`).then(setB).catch((e) => setError(e instanceof ApiError && e.detail ? e.detail : 'Could not load the board.'));
  }, [portalFetch, serviceId]);
  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);

  if (error) return <Container className="py-8"><p className="text-red-700">{error}</p></Container>;
  if (!b) return <Container className="py-8"><Spinner /></Container>;
  const s = b.summary;

  return (
    <Container className="flex flex-col gap-6 py-8">
      <Link href="/portal/qa" className="flex items-center gap-1.5 text-[15px] text-ink-soft hover:text-navy"><ArrowLeft className="h-4 w-4" aria-hidden /> Service checks</Link>
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Live board: {b.service.name}</h1>
        <p className="mt-1 text-[15px] text-ink-soft">{dayLabel(b.service.startsAt)} · updates every 30 seconds · <Link href={`/portal/qa/running/${b.service.id}`} className="font-medium text-navy hover:underline">Running order</Link> · <Link href={`/portal/qa/order/${b.service.id}`} className="font-medium text-navy hover:underline">Order of service</Link></p>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Tile label="Ready" value={s.readinessPercent === null ? '–' : `${s.readinessPercent}%`} sub={`${s.readyOnTime} of ${s.checks} on time`} tone={s.readinessPercent === 100 ? 'green' : 'navy'} />
        <Tile label="Done late" value={String(s.late)} tone={s.late ? 'gold' : 'navy'} />
        <Tile label="Overdue" value={String(s.overdue)} tone={s.overdue ? 'red' : 'navy'} />
        <Tile label="Workers checked in" value={String(b.arrivals.total)} />
      </div>
      {Boolean(s.afterService) && <p className="-mt-3 text-[15px] text-ink-soft">After the service: {s.afterServiceDone} of {s.afterService} closing-down checks done.</p>}

      <Card>
        <CardBody>
          <h2 className="mb-3 font-display text-lg font-semibold text-ink">Checklists</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px]">
              <thead className="text-sm text-ink-soft">
                <tr><th className="py-2 pr-3">Checklist</th><th className="pr-3">Due</th><th className="pr-3">Status</th><th className="pr-3">Result</th><th>By</th></tr>
              </thead>
              {PHASES.map((phase) => {
                const rows = b.checks.filter((c) => phaseOf(c, b.service) === phase);
                if (!rows.length) return null;
                return (
              <tbody key={phase} className="divide-y divide-ink/5">
                <tr><td colSpan={5} className="pb-1 pt-4 text-[13px] font-semibold uppercase tracking-[0.12em] text-brass-dark">{phase}</td></tr>
                {rows.map((c) => (
                  <tr key={`${c.checklistId}-${c.round}`}>
                    <td className="py-2.5 pr-3">
                      <Link href={`/portal/qa/check/${b.service.id}/${c.checklistId}?round=${c.round}`} className="font-medium text-navy hover:underline">{c.name}</Link>
                      <span className="block text-sm text-ink-soft">{c.team ?? 'QA unit'}{c.round > 0 ? ` · ${roundLabel(c.round)}` : ''}</span>
                    </td>
                    <td className="pr-3">{hhmm(c.dueAt)}</td>
                    <td className="pr-3"><StateBadge state={c.state} /></td>
                    <td className="pr-3">{c.submittedAt ? <>{c.passed}/{c.items} done{c.failed ? <span className="text-red-700"> · {c.failed} to follow up</span> : ''}{c.score !== null ? ` · ${c.score}/5` : ''}</> : '–'}</td>
                    <td className="text-sm text-ink-soft">{c.submittedBy ? `${c.submittedBy}, ${hhmm(c.submittedAt!)}` : ''}</td>
                  </tr>
                ))}
              </tbody>
                );
              })}
            </table>
          </div>
        </CardBody>
      </Card>

      {b.service.kind !== 'MIDWEEK' && b.service.kind !== 'NIGHT' && (
        <Card>
          <CardBody>
            <h2 className="mb-1 font-display text-lg font-semibold text-ink">Punctuality</h2>
            <p className="mb-3 text-[15px] text-ink-soft">Workers scanning the door QR, against their department&apos;s call time.</p>
            <table className="w-full text-left text-[15px]">
              <thead className="text-sm text-ink-soft"><tr><th className="py-2 pr-3">Department</th><th className="pr-3">Call time</th><th className="pr-3">On time</th><th className="pr-3">Late</th><th>Not checked in</th></tr></thead>
              <tbody className="divide-y divide-ink/5">
                {b.arrivals.departments.map((d) => (
                  <tr key={d.teamId}>
                    <td className="py-2.5 pr-3 font-medium">{d.team}</td>
                    <td className="pr-3">{hhmm(d.callAt)}</td>
                    <td className="pr-3 text-green-700">{d.onTime}</td>
                    <td className={`pr-3 ${d.late ? 'text-gold-700' : ''}`}>{d.late}</td>
                    <td className="text-ink-soft">{d.notArrived} of {d.members}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="font-display text-lg font-semibold text-ink">Open issues for this service</h2>
            <Link href="/portal/qa/issues" className="text-[15px] text-navy hover:underline">All issues</Link>
          </div>
          {b.issues.length ? (
            <ul className="divide-y divide-ink/5">{b.issues.map((i) => <li key={i.id} className="py-2 text-[15px]"><span className="font-medium">{i.title}</span>{i.note ? <span className="text-ink-soft"> · {i.note}</span> : ''}</li>)}</ul>
          ) : <p className="text-[15px] text-ink-soft">None so far.</p>}
        </CardBody>
      </Card>
    </Container>
  );
}

function Tile({ label, value, sub, tone = 'navy' }: { label: string; value: string; sub?: string; tone?: 'navy' | 'green' | 'gold' | 'red' }) {
  const colour = { navy: 'text-navy', green: 'text-green-700', gold: 'text-gold-700', red: 'text-red-700' }[tone];
  return (
    <div className="rounded-xl border border-ink/10 bg-white p-4">
      <p className={`font-display text-3xl font-semibold ${colour}`}>{value}</p>
      <p className="text-[15px] font-medium text-ink">{label}</p>
      {sub && <p className="text-sm text-ink-soft">{sub}</p>}
    </div>
  );
}
