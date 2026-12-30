'use client';

import { church } from '@churchos/church-config';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { Button, Card, CardBody, Container, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';

type Kind = 'SUNDAY' | 'MIDWEEK' | 'EVENT' | 'NIGHT';
interface Item { label: string; minutes: number }
const KINDS: { value: Kind; label: string }[] = [
  { value: 'SUNDAY', label: 'Sunday service' },
  { value: 'MIDWEEK', label: 'Midweek (Teams)' },
  { value: 'EVENT', label: 'Special events' },
  // Only for churches with a daily online prayer meeting (Limelight's Night Prayers).
  ...(church.qa.night ? [{ value: 'NIGHT' as const, label: `${church.qa.night.name} (online)` }] : []),
];

// The usual order of service each running order starts from.
export function QaProgramme() {
  const { portalFetch } = usePortalApi();
  const [items, setItems] = useState<Record<Kind, Item[]> | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [kind, setKind] = useState<Kind>('SUNDAY');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    portalFetch<{ canEdit: boolean; items: (Item & { kind: Kind })[] }>('/qa/programme')
      .then((r) => {
        setCanEdit(r.canEdit);
        setItems({ SUNDAY: [], MIDWEEK: [], EVENT: [], NIGHT: [], ...Object.fromEntries(KINDS.map((k) => [k.value, r.items.filter((i) => i.kind === k.value).map(({ label, minutes }) => ({ label, minutes }))])) } as Record<Kind, Item[]>);
      })
      .catch((e) => setError(e instanceof ApiError && e.detail ? e.detail : 'Could not load.'));
  }, [portalFetch]);
  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    setMsg(null);
    try {
      await portalFetch(`/qa/programme/${kind}`, { method: 'PUT', body: JSON.stringify({ items: items![kind] }) });
      setMsg({ ok: true, text: 'Saved. New running orders use it from now on.' });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError && err.detail ? err.detail : 'Could not save.' });
    }
  }

  if (error) return <Container className="py-8"><p className="text-red-700">{error}</p></Container>;
  if (!items) return <Container className="py-8"><Spinner /></Container>;
  const list = items[kind];
  const total = list.reduce((a, i) => a + (Number(i.minutes) || 0), 0);
  const set = (next: Item[]) => setItems({ ...items, [kind]: next });

  return (
    <Container className="flex max-w-3xl flex-col gap-5 py-8">
      <Link href="/portal/qa" className="flex items-center gap-1.5 text-[15px] text-ink-soft hover:text-navy"><ArrowLeft className="h-4 w-4" aria-hidden /> Service checks</Link>
      <h1 className="font-display text-2xl font-semibold text-ink">Order of service</h1>
      <div className="flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <button key={k.value} type="button" onClick={() => setKind(k.value)} className={`rounded-full px-4 py-2 text-[15px] font-medium ${kind === k.value ? 'bg-midnight text-ivory' : 'border border-ink/15 bg-white'}`}>{k.label}</button>
        ))}
      </div>
      <Card>
        <CardBody className="flex flex-col gap-2">
          {list.map((it, n) => (
            <div key={n} className="flex items-center gap-2">
              <span className="w-6 text-right text-ink-soft">{n + 1}.</span>
              <input value={it.label} disabled={!canEdit} onChange={(e) => set(list.map((x, j) => (j === n ? { ...x, label: e.target.value } : x)))} className="h-11 min-w-0 flex-1 rounded-lg border border-ink/15 px-3 text-[15px]" />
              <input type="number" min={1} value={it.minutes} disabled={!canEdit} onChange={(e) => set(list.map((x, j) => (j === n ? { ...x, minutes: Number(e.target.value) } : x)))} className="h-11 w-20 rounded-lg border border-ink/15 px-3 text-[15px]" aria-label="Minutes" />
              <span className="text-sm text-ink-soft">min</span>
              {canEdit && <button type="button" aria-label="Remove" onClick={() => set(list.filter((_, j) => j !== n))} className="rounded-lg p-2 text-ink-soft hover:bg-ink/5"><Trash2 className="h-4 w-4" /></button>}
            </div>
          ))}
          <p className="text-[15px] text-ink-soft">Total: {Math.floor(total / 60)} h {total % 60} min</p>
          {canEdit && (
            <div className="flex gap-3">
              <Button type="button" intent="ghost" size="sm" onClick={() => set([...list, { label: '', minutes: 10 }])}><Plus className="h-4 w-4" aria-hidden /> Add part</Button>
              <Button type="button" onClick={save}>Save order of service</Button>
            </div>
          )}
          {msg && <p className={`text-[15px] ${msg.ok ? 'text-green-700' : 'text-red-700'}`}>{msg.text}</p>}
        </CardBody>
      </Card>
    </Container>
  );
}
