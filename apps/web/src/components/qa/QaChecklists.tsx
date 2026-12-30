'use client';

import { church } from '@churchos/church-config';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button, Card, CardBody, Container, Input, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';

type Kind = 'SUNDAY' | 'MIDWEEK' | 'EVENT' | 'NIGHT';
interface Checklist {
  id: string;
  name: string;
  teamId: string | null;
  appliesTo: Kind[];
  rated: boolean;
  anchor: 'START' | 'END';
  opensMinutesBefore: number;
  dueMinutesBefore: number;
  repeatEveryMinutes: number | null;
  callMinutesBefore: number;
  active: boolean;
  items: Item[];
}
interface Item { id: string; label: string; kind?: 'CHECK' | 'YESNO'; flagOn?: boolean; urgent?: boolean }
interface Data { officer?: boolean; checklists: Checklist[]; departments: { id: string; name: string }[]; officers: { id: string; firstName: string; lastName: string }[] }

const KINDS: { value: Kind; label: string }[] = [
  { value: 'SUNDAY', label: 'Sunday service' },
  { value: 'MIDWEEK', label: 'Midweek (Teams)' },
  { value: 'EVENT', label: 'Special events' },
  // Only for churches with a daily online prayer meeting (Limelight's Night Prayers).
  ...(church.qa.night ? [{ value: 'NIGHT' as const, label: `${church.qa.night.name} (online)` }] : []),
];
const blank: Checklist = { id: '', name: '', teamId: null, appliesTo: ['SUNDAY'], rated: false, anchor: 'START', opensMinutesBefore: 60, dueMinutesBefore: 20, repeatEveryMinutes: null, callMinutesBefore: 30, active: true, items: [{ id: '', label: '', kind: 'CHECK' }] };

const when = (m: number, end = false) => { const a = end ? 'the end' : 'the start'; return m === 0 ? `at ${a}` : m > 0 ? `${m} min before ${a}` : `${-m} min after ${a}`; };

// QA officers set up the checklists: items, department, which services,
// when each opens and is due, and an optional repeat during the service.
export function QaChecklists() {
  const { portalFetch } = usePortalApi();
  const ask = useConfirm();
  const [data, setData] = useState<Data | null>(null);
  const [edit, setEdit] = useState<Checklist | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState<string | null>(null);

  const load = useCallback(() => {
    portalFetch<Data>('/qa/checklists').then(setData).catch((e) => setDenied(e instanceof ApiError && e.detail ? e.detail : 'Could not load checklists.'));
  }, [portalFetch]);
  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    if (!edit) return;
    setBusy(true);
    setMsg(null);
    try {
      const { id, ...body } = edit;
      await portalFetch(id ? `/qa/checklists/${id}` : '/qa/checklists', { method: id ? 'PUT' : 'POST', body: JSON.stringify({ ...body, items: edit.items.map((i) => ({ id: i.id || undefined, label: i.label, kind: i.kind ?? 'CHECK', flagOn: i.flagOn ?? true, urgent: Boolean(i.urgent) })) }) });
      setMsg({ ok: true, text: `Saved "${edit.name}".` });
      setEdit(null);
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError && err.detail ? err.detail : 'Could not save.' });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!edit?.id) return;
    if (!(await ask({ title: `Remove "${edit.name}"?`, impact: ['If it has been used, it is kept for past reports but taken out of use.', 'If it has never been used, it is deleted.'], confirmLabel: 'Remove checklist' }))) return;
    setBusy(true);
    try {
      const r = await portalFetch<{ deleted: boolean }>(`/qa/checklists/${edit.id}`, { method: 'DELETE' });
      setMsg({ ok: true, text: r.deleted ? `Deleted "${edit.name}".` : `"${edit.name}" taken out of use (kept for past reports).` });
      setEdit(null);
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError && err.detail ? err.detail : 'Could not remove it.' });
    } finally {
      setBusy(false);
    }
  }

  if (denied) return <Container className="py-8"><p className="text-red-700">{denied}</p></Container>;
  if (!data) return <Container className="py-8"><Spinner /></Container>;
  const dept = (id: string | null) => (id ? data.departments.find((d) => d.id === id)?.name ?? 'Department' : 'QA unit');

  return (
    <Container className="flex max-w-4xl flex-col gap-5 py-8">
      <Link href="/portal/qa" className="flex items-center gap-1.5 text-[15px] text-ink-soft hover:text-navy"><ArrowLeft className="h-4 w-4" aria-hidden /> Service checks</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Checklists</h1>
          <p className="mt-1 text-[15px] text-ink-soft">
            {`QA officers: ${data.officers.map((o) => `${o.firstName} ${o.lastName}`).join(', ') || 'none yet'}. Only Super Admins and QA officers can change checklists; heads of department fill them in.`}
          </p>
        </div>
        {!edit && <Button type="button" onClick={() => setEdit({ ...blank, teamId: data.officer === false ? data.departments[0]?.id ?? null : null, items: [{ id: '', label: '', kind: 'CHECK' }] })}><Plus className="h-4 w-4" aria-hidden /> New checklist</Button>}
      </div>
      {msg && <p className={`text-[15px] ${msg.ok ? 'text-green-700' : 'text-red-700'}`} role="status">{msg.text}</p>}

      {edit && (
        <Card>
          <CardBody className="flex flex-col gap-4">
            <h2 className="font-display text-lg font-semibold text-ink">{edit.id ? `Edit: ${edit.name}` : 'New checklist'}</h2>
            <Input label="Name" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            <label className="flex flex-col gap-1.5 text-[15px] font-medium text-ink">
              Who fills it in
              <select value={edit.teamId ?? ''} onChange={(e) => setEdit({ ...edit, teamId: e.target.value || null })} className="h-11 rounded-lg border border-ink/15 bg-white px-3 font-normal">
                {data.officer !== false && <option value="">QA unit (officers)</option>}
                {data.departments.map((d) => <option key={d.id} value={d.id}>{d.name} (head of department)</option>)}
              </select>
            </label>
            <fieldset className="flex flex-wrap gap-4">
              <legend className="mb-1.5 text-[15px] font-medium text-ink">Used for</legend>
              {KINDS.map((k) => (
                <label key={k.value} className="flex items-center gap-2 text-[15px]">
                  <input type="checkbox" className="h-5 w-5" checked={edit.appliesTo.includes(k.value)} onChange={(e) => setEdit({ ...edit, appliesTo: e.target.checked ? [...edit.appliesTo, k.value] : edit.appliesTo.filter((x) => x !== k.value) })} />
                  {k.label}
                </label>
              ))}
            </fieldset>
            <fieldset className="flex flex-wrap gap-4">
              <legend className="mb-1.5 text-[15px] font-medium text-ink">When</legend>
              {([['START', 'Before or during the service'], ['END', 'After the service (closing down)']] as const).map(([v, l]) => (
                <label key={v} className="flex items-center gap-2 text-[15px]">
                  <input type="radio" name="anchor" className="h-5 w-5" checked={edit.anchor === v} onChange={() => setEdit({ ...edit, anchor: v, ...(v === 'END' ? { opensMinutesBefore: 15, dueMinutesBefore: -45, repeatEveryMinutes: null } : { opensMinutesBefore: 60, dueMinutesBefore: 20 }) })} />
                  {l}
                </label>
              ))}
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <Timing label="Opens" end={edit.anchor === 'END'} value={edit.opensMinutesBefore} onChange={(v) => setEdit({ ...edit, opensMinutesBefore: v })} />
              <Timing label="Due by" end={edit.anchor === 'END'} value={edit.dueMinutesBefore} onChange={(v) => setEdit({ ...edit, dueMinutesBefore: v })} />
              {edit.anchor === 'START' && <Input label="Repeat during the service every (minutes, blank = once)" type="number" min={10} value={edit.repeatEveryMinutes ?? ''} onChange={(e) => setEdit({ ...edit, repeatEveryMinutes: e.target.value ? Number(e.target.value) : null })} />}
              <Input label="Workers' call time (minutes before start)" type="number" min={0} value={edit.callMinutesBefore} onChange={(e) => setEdit({ ...edit, callMinutesBefore: Number(e.target.value || 0) })} />
            </div>
            <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" className="h-5 w-5" checked={edit.rated} onChange={(e) => setEdit({ ...edit, rated: e.target.checked })} /> Score each item 1–5 (e.g. cleanliness)</label>
            <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" className="h-5 w-5" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> In use</label>

            <div className="flex flex-col gap-2">
              <p className="text-[15px] font-medium text-ink">Items</p>
              {edit.items.map((it, n) => {
                const upd = (patch: Partial<Item>) => setEdit({ ...edit, items: edit.items.map((x, j) => (j === n ? { ...x, ...patch } : x)) });
                return (
                  <div key={n} className="flex flex-col gap-2 rounded-lg border border-ink/10 p-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 text-right text-ink-soft">{n + 1}.</span>
                      <input value={it.label} onChange={(e) => upd({ label: e.target.value })} className="h-11 min-w-0 flex-1 rounded-lg border border-ink/15 px-3 text-[15px]" placeholder={it.kind === 'YESNO' ? 'e.g. Any lost or found items to report?' : 'e.g. Microphones tested'} />
                      <IconBtn label="Move up" disabled={n === 0} onClick={() => setEdit({ ...edit, items: swap(edit.items, n, n - 1) })}><ArrowUp className="h-4 w-4" /></IconBtn>
                      <IconBtn label="Move down" disabled={n === edit.items.length - 1} onClick={() => setEdit({ ...edit, items: swap(edit.items, n, n + 1) })}><ArrowDown className="h-4 w-4" /></IconBtn>
                      <IconBtn label="Remove" onClick={() => setEdit({ ...edit, items: edit.items.filter((_, j) => j !== n) })}><Trash2 className="h-4 w-4" /></IconBtn>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pl-8 text-sm">
                      <select value={it.kind ?? 'CHECK'} onChange={(e) => upd({ kind: e.target.value as 'CHECK' | 'YESNO', flagOn: true, urgent: false })} className="h-9 rounded-lg border border-ink/15 bg-white px-2" aria-label="Item type">
                        <option value="CHECK">Task: Done / Not done / N/A</option>
                        <option value="YESNO">Question: Yes / No</option>
                      </select>
                      {it.kind === 'YESNO' && (
                        <>
                          <label className="flex items-center gap-1.5">
                            Follow up when the answer is
                            <select value={it.flagOn === false ? 'no' : 'yes'} onChange={(e) => upd({ flagOn: e.target.value === 'yes' })} className="h-9 rounded-lg border border-ink/15 bg-white px-2">
                              <option value="yes">Yes</option>
                              <option value="no">No</option>
                            </select>
                          </label>
                          <label className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4" checked={Boolean(it.urgent)} onChange={(e) => upd({ urgent: e.target.checked })} /> Tell a pastor straight away</label>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
              <div><Button type="button" intent="ghost" size="sm" onClick={() => setEdit({ ...edit, items: [...edit.items, { id: '', label: '', kind: 'CHECK' }] })}><Plus className="h-4 w-4" aria-hidden /> Add item</Button></div>
            </div>
            <div className="flex gap-3">
              <Button type="button" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save checklist'}</Button>
              <Button type="button" intent="ghost" onClick={() => setEdit(null)}>Cancel</Button>
              {edit.id && <Button type="button" intent="danger" className="ml-auto" onClick={remove} disabled={busy}><Trash2 className="h-4 w-4" aria-hidden /> Remove checklist</Button>}
            </div>
          </CardBody>
        </Card>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {data.checklists.map((c) => (
          <Card key={c.id} className={c.active ? '' : 'opacity-60'}>
            <CardBody className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">{c.name}{!c.active && ' (not in use)'}</p>
                  <p className="text-sm text-ink-soft">{dept(c.teamId)} · {c.appliesTo.map((k) => KINDS.find((x) => x.value === k)?.label).join(', ')}</p>
                </div>
                <Button type="button" intent="secondary" size="sm" onClick={() => { setEdit({ ...c, items: c.items.map((i) => ({ id: i.id, label: i.label, kind: i.kind ?? 'CHECK', flagOn: i.flagOn ?? true, urgent: Boolean(i.urgent) })) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</Button>
              </div>
              <p className="text-sm text-ink-soft">
                {c.anchor === 'END' ? 'After the service: opens' : 'Opens'} {when(c.opensMinutesBefore, c.anchor === 'END')}, due {when(c.dueMinutesBefore, c.anchor === 'END')}{c.repeatEveryMinutes ? `, then every ${c.repeatEveryMinutes} min` : ''}{c.teamId ? ` · call time ${c.callMinutesBefore} min before` : ''}{c.rated ? ' · scored 1–5' : ''}
              </p>
              <ol className="list-decimal pl-5 text-[15px] text-ink">
                {c.items.map((i) => <li key={i.id}>{i.label}{i.kind === 'YESNO' && <span className="text-sm text-ink-soft"> (Yes/No{i.urgent ? ', pastor alerted' : ''})</span>}</li>)}
              </ol>
            </CardBody>
          </Card>
        ))}
      </div>
    </Container>
  );
}

function swap<T>(arr: T[], a: number, b: number): T[] {
  const out = [...arr];
  [out[a], out[b]] = [out[b], out[a]];
  return out;
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="rounded-lg p-2 text-ink-soft hover:bg-ink/5 disabled:opacity-30">{children}</button>;
}

function Timing({ label, value, onChange, end = false }: { label: string; value: number; onChange: (v: number) => void; end?: boolean }) {
  const after = value < 0;
  const of = end ? 'the end' : 'the start';
  return (
    <div className="flex flex-col gap-1.5 text-[15px] font-medium text-ink">
      {label}
      <div className="flex gap-2">
        <input type="number" min={0} value={Math.abs(value)} onChange={(e) => onChange((after ? -1 : 1) * Number(e.target.value || 0))} className="h-11 w-24 rounded-lg border border-ink/15 px-3 font-normal" aria-label={`${label} minutes`} />
        <select value={after ? 'after' : 'before'} onChange={(e) => onChange((e.target.value === 'after' ? -1 : 1) * Math.abs(value))} className="h-11 flex-1 rounded-lg border border-ink/15 bg-white px-3 font-normal" aria-label={`${label} before or after`}>
          <option value="before">minutes before {of}</option>
          <option value="after">minutes after {of}</option>
        </select>
      </div>
    </div>
  );
}
