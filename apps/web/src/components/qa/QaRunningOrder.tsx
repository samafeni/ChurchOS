'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Flag, Play, Undo2 } from 'lucide-react';
import { Button, Card, CardBody, Container, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { cn } from '@/lib/utils';
import { dayLabel, hhmm, QaServiceRow } from './qa-ui';

interface Seg { id: string; section?: string | null; roleLabel?: string; leaderName?: string | null; label: string; plannedMinutes: number; plannedStart: string; startedAt: string | null; actualMinutes: number | null; lateMinutes: number | null; overMinutes: number | null }
interface Running { service: QaServiceRow; segments: Seg[]; startDelay: number | null; plannedEnd: string; endOverrun: number | null; endedAt: string | null }

const mins = (m: number | null, early = 'early', late = 'late') => (m === null ? '' : m === 0 ? 'on time' : m > 0 ? `${m} min ${late}` : `${-m} min ${early}`);

// The Service Quality Officer taps as each part of the service begins; the
// app compares it with the usual order of service.
export function QaRunningOrder({ serviceId }: { serviceId: string }) {
  const { portalFetch } = usePortalApi();
  const [r, setR] = useState<Running | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);

  const load = useCallback(() => {
    portalFetch<Running>(`/qa/running/${serviceId}`).then(setR).catch((e) => setError(e instanceof ApiError && e.detail ? e.detail : 'Could not load the running order.'));
  }, [portalFetch, serviceId]);
  useEffect(() => {
    load();
    const t = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(t);
  }, [load]);

  async function act(path: string) {
    setBusy(true);
    try {
      setR(await portalFetch<Running>(`/qa/running/${serviceId}/${path}`, { method: 'POST' }));
    } finally {
      setBusy(false);
    }
  }

  if (error) return <Container className="py-8"><p className="text-red-700">{error}</p></Container>;
  if (!r) return <Container className="py-8"><Spinner /></Container>;
  const next = r.segments.find((s) => !s.startedAt);
  const current = [...r.segments].reverse().find((s) => s.startedAt);
  const runningFor = current && !r.endedAt ? Math.max(0, Math.round((Date.now() - new Date(current.startedAt!).getTime()) / 60000)) : null;

  return (
    <Container className="flex max-w-3xl flex-col gap-5 py-8">
      <Link href={`/portal/qa/board/${serviceId}`} className="flex items-center gap-1.5 text-[15px] text-ink-soft hover:text-navy"><ArrowLeft className="h-4 w-4" aria-hidden /> Live board</Link>
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Running order: {r.service.name}</h1>
        <p className="mt-1 text-[15px] text-ink-soft">{dayLabel(r.service.startsAt)} · planned to finish {hhmm(r.plannedEnd)}</p>
      </div>

      <Card className="border-navy/20">
        <CardBody className="flex flex-col items-center gap-3 text-center">
          {r.endedAt ? (
            <>
              <p className="font-display text-xl font-semibold text-ink">Service finished at {hhmm(r.endedAt)}</p>
              <p className="text-[15px] text-ink-soft">Started {mins(r.startDelay)} · finished {mins(r.endOverrun, 'early', 'over')}</p>
            </>
          ) : (
            <>
              {current && (
                <p className="text-[15px] text-ink-soft">
                  Now: <strong className="text-ink">{current.label}</strong>{current.leaderName ? ` (${current.leaderName})` : ''} · {runningFor} of {current.plannedMinutes} min
                  {runningFor !== null && runningFor > current.plannedMinutes && <span className="font-semibold text-red-700"> · {runningFor - current.plannedMinutes} min over</span>}
                </p>
              )}
              {next ? (
                <Button type="button" size="lg" onClick={() => act(`start/${next.id}`)} disabled={busy} className="w-full max-w-sm">
                  <Play className="h-5 w-5" aria-hidden /> Start: {next.label}
                </Button>
              ) : (
                <Button type="button" size="lg" intent="accent" onClick={() => act('end')} disabled={busy} className="w-full max-w-sm">
                  <Flag className="h-5 w-5" aria-hidden /> End service
                </Button>
              )}
              {next && <p className="text-sm text-ink-soft">Planned for {hhmm(next.plannedStart)}</p>}
            </>
          )}
          {current && <Button type="button" intent="ghost" size="sm" onClick={() => act('undo')} disabled={busy}><Undo2 className="h-4 w-4" aria-hidden /> Undo last tap</Button>}
        </CardBody>
      </Card>

      <Card>
        <CardBody className="p-0">
          <table className="w-full text-left text-[15px]">
            <thead className="text-sm text-ink-soft"><tr><th className="px-4 py-2">Part</th><th className="pr-3">Planned</th><th className="pr-3">Actual</th><th className="pr-4">Length</th></tr></thead>
            <tbody className="divide-y divide-ink/5">
              {r.segments.map((s) => (
                <tr key={s.id} className={cn(s.id === current?.id && !r.endedAt && 'bg-navy-50')}>
                  <td className="px-4 py-2.5 font-medium text-ink">{s.label}{s.leaderName && <span className="block text-sm font-normal text-ink-soft">{s.roleLabel}: {s.leaderName}</span>}</td>
                  <td className="pr-3">{hhmm(s.plannedStart)} · {s.plannedMinutes} min</td>
                  <td className={cn('pr-3', (s.lateMinutes ?? 0) > 5 && 'text-red-700')}>{s.startedAt ? `${hhmm(s.startedAt)}${s.lateMinutes ? ` (${mins(s.lateMinutes)})` : ''}` : '–'}</td>
                  <td className={cn('pr-4', (s.overMinutes ?? 0) >= 5 && 'font-semibold text-red-700')}>{s.actualMinutes !== null ? `${s.actualMinutes} min${s.overMinutes ? ` (${s.overMinutes > 0 ? '+' : ''}${s.overMinutes})` : ''}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardBody>
      </Card>
      <p className="text-sm text-ink-soft">Change the parts or who takes them in <Link href={`/portal/qa/order/${serviceId}`} className="font-semibold text-navy underline">this service&apos;s order of service</Link>.</p>
    </Container>
  );
}
