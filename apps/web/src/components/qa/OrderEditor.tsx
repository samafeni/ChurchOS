'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Building2, Heading, Plus, Trash2, User, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { cn } from '@/lib/utils';

export interface Part {
  id?: string;
  section?: string | null;
  label: string;
  minutes: number;
  roleLabel?: string | null;
  leaderName?: string | null;
  leaderPersonId?: string | null;
  leaderTeamId?: string | null;
}

export type Row = ({ type: 'section'; label: string } | ({ type: 'part' } & Part)) & { key: string };

export interface Team { id: string; name: string; kind?: string }

let seq = 0;
const key = () => `r${++seq}`;

/** Parts → editor rows, with a heading row wherever the section changes. */
export function toRows(parts: Part[]): Row[] {
  const rows: Row[] = [];
  let section: string | null | undefined;
  for (const p of parts) {
    if (p.section && p.section !== section) rows.push({ type: 'section', label: p.section, key: key() });
    section = p.section;
    rows.push({ type: 'part', ...p, key: key() });
  }
  return rows;
}

/** Editor rows → parts, each under the heading above it. */
export function toParts(rows: Row[]): Part[] {
  let section: string | null = null;
  const out: Part[] = [];
  for (const r of rows) {
    if (r.type === 'section') section = r.label.trim() || null;
    else if (r.label.trim()) {
      const { type: _t, key: _k, ...p } = r;
      out.push({ ...p, label: p.label.trim(), section });
    }
  }
  return out;
}

export const ROLE_LABELS = ['Leader', 'Led by', 'Pastor', 'Minister', 'Host', 'Speaker', 'Moderator'];

const ukTime = (d: Date) => d.toLocaleTimeString('en-US', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: true });

/**
 * The parts of a service in order: name, minutes and who takes each part
 * (a person, a department, or just a name), under optional headings such
 * as "First Service". Parts can be added, moved and removed.
 */
export function OrderEditor({ rows, onChange, canEdit, startsAt, teams, locked = new Set() }: { rows: Row[]; onChange: (rows: Row[]) => void; canEdit: boolean; startsAt?: string; teams: Team[]; locked?: Set<string> }) {
  const set = (k: string, patch: Partial<Part> & { label?: string }) => onChange(rows.map((r) => (r.key === k ? ({ ...r, ...patch } as Row) : r)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  let t = startsAt ? new Date(startsAt).getTime() : 0;
  let n = 0;
  const total = rows.reduce((a, r) => a + (r.type === 'part' ? Number(r.minutes) || 0 : 0), 0);

  return (
    <div className="flex flex-col gap-2">
      {!rows.length && <p className="text-[15px] text-ink-soft">No parts yet. Add the first part below.</p>}
      {rows.map((r, i) => {
        const tools = canEdit && (
          <div className="flex shrink-0 items-center">
            <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-lg p-1.5 text-ink-soft hover:bg-ink/5 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
            <button type="button" aria-label="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)} className="rounded-lg p-1.5 text-ink-soft hover:bg-ink/5 disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
            <button type="button" aria-label="Remove" disabled={r.type === 'part' && Boolean(r.id && locked.has(r.id))} onClick={() => onChange(rows.filter((x) => x.key !== r.key))} className="rounded-lg p-1.5 text-ink-soft hover:bg-red-50 hover:text-red-700 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
          </div>
        );
        if (r.type === 'section') {
          return (
            <div key={r.key} className="mt-3 flex items-center gap-2 border-b border-brass/40 pb-2">
              <Heading className="h-4 w-4 shrink-0 text-brass-dark" aria-hidden />
              <input value={r.label} disabled={!canEdit} placeholder="Heading, e.g. First Service" onChange={(e) => set(r.key, { label: e.target.value })} className="h-10 min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 font-display text-lg font-semibold text-ink hover:border-ink/10 focus:border-brass focus:outline-none" aria-label="Heading" />
              {tools}
            </div>
          );
        }
        n++;
        const start = t;
        t += (Number(r.minutes) || 0) * 60_000;
        return (
          <div key={r.key} className="rounded-xl border border-ink/10 bg-white p-3">
            <div className="flex items-center gap-2">
              <span className="w-6 shrink-0 text-right text-ink-soft">{n}.</span>
              <input value={r.label} disabled={!canEdit} placeholder="Part, e.g. Opening prayer" onChange={(e) => set(r.key, { label: e.target.value })} className="h-11 min-w-0 flex-1 rounded-lg border border-ink/15 px-3 text-[15px] font-medium" aria-label="Part" />
              <input type="number" min={1} max={300} value={r.minutes} disabled={!canEdit} onChange={(e) => set(r.key, { minutes: Number(e.target.value) })} className="h-11 w-20 rounded-lg border border-ink/15 px-3 text-[15px]" aria-label="Minutes" />
              <span className="text-sm text-ink-soft">min</span>
              {tools}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 pl-8">
              <select value={r.roleLabel || (r.leaderTeamId ? 'Led by' : 'Leader')} disabled={!canEdit} onChange={(e) => set(r.key, { roleLabel: e.target.value })} className="h-10 rounded-lg border border-ink/15 bg-white px-2 text-[15px]" aria-label="Role">
                {ROLE_LABELS.map((l) => <option key={l}>{l}</option>)}
              </select>
              <div className="min-w-[220px] flex-1">
                <LeaderPicker value={r} teams={teams} disabled={!canEdit} onChange={(v) => set(r.key, v)} />
              </div>
              {startsAt && <span className="text-sm text-ink-soft">{ukTime(new Date(start))} – {ukTime(new Date(t))}</span>}
            </div>
          </div>
        );
      })}
      <p className="text-[15px] text-ink-soft">Total: {Math.floor(total / 60)} h {total % 60} min{startsAt && total ? ` · ends ${ukTime(new Date(new Date(startsAt).getTime() + total * 60_000))}` : ''}</p>
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" intent="secondary" size="sm" onClick={() => onChange([...rows, { type: 'part', label: '', minutes: 5, key: key() }])}><Plus className="h-4 w-4" aria-hidden /> Add part</Button>
          <Button type="button" intent="ghost" size="sm" onClick={() => onChange([...rows, { type: 'section', label: '', key: key() }])}><Heading className="h-4 w-4" aria-hidden /> Add heading</Button>
        </div>
      )}
    </div>
  );
}

interface Pick { leaderName?: string | null; leaderPersonId?: string | null; leaderTeamId?: string | null }

/** Choose who takes a part: search a person, pick a department, or type any name. */
export function LeaderPicker({ value, teams, disabled, onChange, placeholder = 'Who takes this part? (optional)' }: { value: Pick; teams: Team[]; disabled?: boolean; onChange: (v: Pick) => void; placeholder?: string }) {
  const { portalFetch } = usePortalApi();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState<{ id: string; name: string }[]>([]);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (q.trim().length < 2) {
      setPeople([]);
      return;
    }
    const t = setTimeout(() => {
      portalFetch<{ id: string; name: string }[]>(`/qa/order/people?q=${encodeURIComponent(q.trim())}`).then(setPeople).catch(() => setPeople([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q, portalFetch]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const linked = Boolean(value.leaderPersonId || value.leaderTeamId);
  if (value.leaderName) {
    return (
      <div className="flex h-10 items-center gap-2 rounded-lg border border-ink/15 bg-ivory/40 px-2">
        {value.leaderTeamId ? <Building2 className="h-4 w-4 shrink-0 text-navy" aria-hidden /> : <User className={cn('h-4 w-4 shrink-0', linked ? 'text-navy' : 'text-ink-faint')} aria-hidden />}
        <input
          value={value.leaderName}
          disabled={disabled}
          onChange={(e) => onChange({ ...value, leaderName: e.target.value })}
          className="h-8 min-w-0 flex-1 bg-transparent text-[15px] text-ink focus:outline-none"
          aria-label="Name as it appears"
          title={linked ? 'You can change how the name appears, e.g. add Pst or Dr' : undefined}
        />
        {!linked && <span className="hidden text-xs text-ink-faint sm:inline">name only, no message</span>}
        {!disabled && (
          <button type="button" aria-label="Clear" onClick={() => onChange({ leaderName: null, leaderPersonId: null, leaderTeamId: null })} className="rounded p-1 text-ink-soft hover:bg-ink/5"><X className="h-4 w-4" /></button>
        )}
      </div>
    );
  }
  if (disabled) return <span className="text-[15px] text-ink-faint">Nobody yet</span>;
  const needle = q.trim().toLowerCase();
  const teamHits = needle ? teams.filter((t) => t.name.toLowerCase().includes(needle)).slice(0, 5) : teams.slice(0, 6);
  return (
    <div ref={box} className="relative">
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder}
        className="h-10 w-full rounded-lg border border-dashed border-ink/20 px-3 text-[15px]"
        aria-label="Who takes this part"
      />
      {open && (
        <div className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-ink/10 bg-white py-1 shadow-lg">
          {people.map((p) => (
            <button key={p.id} type="button" onClick={() => { onChange({ leaderName: p.name, leaderPersonId: p.id, leaderTeamId: null }); setQ(''); setOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[15px] hover:bg-navy-50">
              <User className="h-4 w-4 text-navy" aria-hidden /> {p.name}
            </button>
          ))}
          {teamHits.map((t) => (
            <button key={t.id} type="button" onClick={() => { onChange({ leaderName: t.name, leaderTeamId: t.id, leaderPersonId: null }); setQ(''); setOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[15px] hover:bg-navy-50">
              <Building2 className="h-4 w-4 text-navy" aria-hidden /> {t.name} <span className="text-sm text-ink-faint">(everyone in it)</span>
            </button>
          ))}
          {q.trim() && (
            <button type="button" onClick={() => { onChange({ leaderName: q.trim(), leaderPersonId: null, leaderTeamId: null }); setQ(''); setOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[15px] text-ink-soft hover:bg-navy-50">
              Use &ldquo;{q.trim()}&rdquo; as a name only (no message sent)
            </button>
          )}
          {needle.length >= 2 && !people.length && !teamHits.length && <p className="px-3 py-2 text-sm text-ink-faint">No one found by that name.</p>}
          {needle.length < 2 && <p className="px-3 py-2 text-sm text-ink-faint">Type a name to find a person.</p>}
        </div>
      )}
    </div>
  );
}
