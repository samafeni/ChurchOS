'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button, Card, CardBody, Container, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { cn } from '@/lib/utils';
import { formatDmy } from '@/lib/format';

interface Issue {
  id: string;
  title: string;
  note: string | null;
  team: string | null;
  createdAt: string;
  resolution: string | null;
  resolvedAt: string | null;
  service: { name: string; startsAt: string } | null;
}

// Things to fix from failed or low-scored checks, until someone closes them.
export function QaIssues() {
  const { portalFetch } = usePortalApi();
  const [tab, setTab] = useState<'OPEN' | 'RESOLVED'>('OPEN');
  const [rows, setRows] = useState<Issue[] | null>(null);
  const [fixing, setFixing] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setRows(null);
    portalFetch<Issue[]>(`/qa/issues?status=${tab}`).then(setRows).catch(() => setRows([]));
  }, [portalFetch, tab]);
  useEffect(() => {
    load();
  }, [load]);

  async function resolve(id: string) {
    setError(null);
    try {
      await portalFetch(`/qa/issues/${id}/resolve`, { method: 'POST', body: JSON.stringify({ resolution: text }) });
      setFixing(null);
      setText('');
      load();
    } catch (err) {
      setError(err instanceof ApiError && err.detail ? err.detail : 'Could not close this issue.');
    }
  }

  return (
    <Container className="flex max-w-3xl flex-col gap-5 py-8">
      <Link href="/portal/qa" className="flex items-center gap-1.5 text-[15px] text-ink-soft hover:text-navy"><ArrowLeft className="h-4 w-4" aria-hidden /> Service checks</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold text-ink">Issues to fix</h1>
        <div className="flex gap-2">
          {(['OPEN', 'RESOLVED'] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={cn('rounded-full px-4 py-2 text-[15px] font-medium', tab === t ? 'bg-midnight text-ivory' : 'border border-ink/15 bg-white text-ink')}>
              {t === 'OPEN' ? 'Open' : 'Fixed'}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="text-red-700">{error}</p>}
      {!rows ? <Spinner /> : !rows.length ? (
        <Card><CardBody className="text-[15px] text-ink-soft">{tab === 'OPEN' ? 'Nothing to fix. Well done.' : 'Nothing fixed yet.'}</CardBody></Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((i) => (
            <li key={i.id}>
              <Card>
                <CardBody className="flex flex-col gap-2">
                  <p className="font-medium text-ink">{i.title}</p>
                  {i.note && <p className="text-[15px] text-ink-soft">{i.note}</p>}
                  <p className="text-sm text-ink-soft">{i.team ?? 'QA unit'}{i.service ? ` · ${i.service.name}, ${formatDmy(i.service.startsAt)}` : ''} · raised {formatDmy(i.createdAt)}</p>
                  {i.resolvedAt && <p className="text-sm text-green-700">Fixed {formatDmy(i.resolvedAt)}: {i.resolution}</p>}
                  {tab === 'OPEN' && (fixing === i.id ? (
                    <div className="flex flex-wrap gap-2">
                      <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="What was done?" className="h-11 min-w-0 flex-1 rounded-lg border border-ink/15 px-3 text-[15px]" />
                      <Button type="button" onClick={() => resolve(i.id)}>Mark fixed</Button>
                      <Button type="button" intent="ghost" onClick={() => setFixing(null)}>Cancel</Button>
                    </div>
                  ) : (
                    <div><Button type="button" intent="secondary" size="sm" onClick={() => { setFixing(i.id); setText(''); }}>Mark fixed</Button></div>
                  ))}
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
