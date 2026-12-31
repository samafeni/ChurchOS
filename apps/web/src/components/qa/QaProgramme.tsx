'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { Button, Card, CardBody, Container, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { OrderEditor, Part, Row, Team, toParts, toRows } from './OrderEditor';

interface Template { key: string; name: string; named: boolean; items: Part[] }

// The usual order of service for Sundays, midweek and each named special
// event. Each service starts from one of these and can then be changed.
export function QaProgramme() {
  const { portalFetch } = usePortalApi();
  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [active, setActive] = useState('SUNDAY');
  const [rows, setRows] = useState<Row[]>([]);
  const [name, setName] = useState('');
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const err = (e: unknown, fallback: string) => (e instanceof ApiError && e.detail ? e.detail : fallback);

  const load = useCallback(
    (select?: string) =>
      portalFetch<{ canEdit: boolean; templates: Template[] }>('/qa/order/templates')
        .then((r) => {
          setCanEdit(r.canEdit);
          setTemplates(r.templates);
          const pick = r.templates.find((t) => t.key === (select ?? active)) ?? r.templates[0];
          setActive(pick.key);
          setRows(toRows(pick.items));
          setName(pick.name);
        })
        .catch((e) => setError(err(e, 'Could not load.'))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [portalFetch],
  );
  useEffect(() => {
    void load();
    portalFetch<Team[]>('/qa/order/teams').then(setTeams).catch(() => undefined);
  }, [load, portalFetch]);

  function choose(t: Template) {
    setActive(t.key);
    setRows(toRows(t.items));
    setName(t.name);
    setMsg(null);
  }

  async function save() {
    setMsg(null);
    setBusy(true);
    try {
      await portalFetch(`/qa/order/templates/${active}`, { method: 'PUT', body: JSON.stringify({ name, items: toParts(rows) }) });
      setMsg({ ok: true, text: 'Saved. Services that use this template start from it from now on.' });
      await load(active);
    } catch (e) {
      setMsg({ ok: false, text: err(e, 'Could not save.') });
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    setMsg(null);
    try {
      const t = await portalFetch<Template>('/qa/order/templates', { method: 'POST', body: JSON.stringify({ name: newName }) });
      setNewName('');
      setAdding(false);
      await load(t.key);
    } catch (e) {
      setMsg({ ok: false, text: err(e, 'Could not add the special event.') });
    }
  }

  async function remove() {
    if (!window.confirm(`Remove the "${name}" template? Services already planned from it keep their order of service.`)) return;
    try {
      await portalFetch(`/qa/order/templates/${active}`, { method: 'DELETE' });
      await load('SUNDAY');
    } catch (e) {
      setMsg({ ok: false, text: err(e, 'Could not remove it.') });
    }
  }

  if (error) return <Container className="py-8"><p className="text-red-700">{error}</p></Container>;
  if (!templates) return <Container className="py-8"><Spinner /></Container>;
  const current = templates.find((t) => t.key === active);

  return (
    <Container className="flex max-w-3xl flex-col gap-5 py-8">
      <Link href="/portal/qa/order" className="flex items-center gap-1.5 text-[15px] text-ink-soft hover:text-navy"><ArrowLeft className="h-4 w-4" aria-hidden /> Order of service</Link>
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Order of service templates</h1>
        <p className="mt-1 text-[15px] text-ink-soft">The usual order for each kind of service. Each service starts from its template, and you can then change it, add who takes each part and send it out.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {templates.map((t) => (
          <button key={t.key} type="button" onClick={() => choose(t)} className={`rounded-full px-4 py-2 text-[15px] font-medium ${active === t.key ? 'bg-midnight text-ivory' : 'border border-ink/15 bg-white'}`}>{t.name}</button>
        ))}
        {canEdit && !adding && (
          <button type="button" onClick={() => setAdding(true)} className="flex items-center gap-1 rounded-full border border-dashed border-ink/25 px-4 py-2 text-[15px] font-medium text-navy"><Plus className="h-4 w-4" aria-hidden /> New special event</button>
        )}
      </div>
      {adding && (
        <Card>
          <CardBody className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-[15px] font-medium text-ink">
              Name of the special event
              <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} placeholder="e.g. Crossover Service, Holy Ghost Night" className="h-11 rounded-lg border border-ink/15 px-3 font-normal" />
            </label>
            <Button type="button" onClick={create} disabled={!newName.trim()}>Add</Button>
            <Button type="button" intent="ghost" onClick={() => setAdding(false)}>Cancel</Button>
          </CardBody>
        </Card>
      )}
      <Card>
        <CardBody className="flex flex-col gap-3">
          {current?.named && canEdit && (
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-[15px] font-medium text-ink">
                Name
                <input value={name} onChange={(e) => setName(e.target.value)} className="h-11 rounded-lg border border-ink/15 px-3 font-normal" />
              </label>
              <Button type="button" intent="ghost" size="sm" onClick={remove}><Trash2 className="h-4 w-4" aria-hidden /> Remove template</Button>
            </div>
          )}
          <OrderEditor rows={rows} onChange={setRows} canEdit={canEdit} teams={teams} />
          {canEdit && <div><Button type="button" onClick={save} disabled={busy}>Save template</Button></div>}
          {msg && <p className={`text-[15px] ${msg.ok ? 'text-green-700' : 'text-red-700'}`}>{msg.text}</p>}
        </CardBody>
      </Card>
    </Container>
  );
}
