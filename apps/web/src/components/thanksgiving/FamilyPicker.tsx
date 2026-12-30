'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { usePortalApi } from '@/hooks/usePortalApi';

export interface PickedFamily { id: string | null; name: string; surname: string }
interface Hit { id: string; name: string; surname: string; people: number }

// Search the church's registered families by surname. Staff may also type a
// family that isn't registered yet (allowFree); members must pick from the list.
export function FamilyPicker({ value, onChange, allowFree = false, notListed }: { value: PickedFamily | null; onChange: (f: PickedFamily | null) => void; allowFree?: boolean; notListed?: React.ReactNode }) {
  const { portalFetch } = usePortalApi();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return setHits(null);
    const t = setTimeout(() => portalFetch<Hit[]>(`/thanksgiving/families?q=${encodeURIComponent(term)}`).then(setHits).catch(() => setHits([])), 250);
    return () => clearTimeout(t);
  }, [q, portalFetch]);

  useEffect(() => {
    const close = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  if (value)
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-[15px] font-medium text-ink">Family</span>
        <div className="flex h-11 items-center justify-between gap-2 rounded-lg border border-navy/30 bg-navy-50 px-3">
          <span className="font-medium text-ink">{value.name}{!value.id && <span className="ml-2 text-sm font-normal text-ink-soft">(not registered yet)</span>}</span>
          <button type="button" onClick={() => { onChange(null); setQ(''); }} className="flex items-center gap-1 text-sm text-ink-soft hover:text-navy"><X className="h-4 w-4" aria-hidden /> Change</button>
        </div>
      </div>
    );

  const term = q.trim();
  return (
    <div ref={box} className="relative flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[15px] font-medium text-ink">Family</label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden />
        <input
          id={id}
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search by surname, e.g. Odukoya"
          autoComplete="off"
          role="combobox"
          aria-expanded={open && term.length >= 2}
          aria-controls={`${id}-list`}
          className="h-11 w-full rounded-lg border border-ink/15 bg-white pl-9 pr-3 text-[16px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/30"
        />
      </div>
      {open && term.length >= 2 && hits && (
        <ul id={`${id}-list`} role="listbox" className="absolute left-0 right-0 top-full z-20 mt-1 max-h-72 overflow-auto rounded-xl border border-ink/10 bg-white p-1 shadow-lg">
          {hits.map((h) => (
            <li key={h.id} role="option" aria-selected={false}>
              <button type="button" onClick={() => { onChange({ id: h.id, name: h.name, surname: h.surname }); setOpen(false); }} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-ivory">
                <span className="font-medium text-ink">{h.name}</span>
                <span className="text-sm text-ink-soft">{h.people} {h.people === 1 ? 'person' : 'people'}</span>
              </button>
            </li>
          ))}
          {allowFree && (
            <li>
              <button type="button" onClick={() => { const s = term.replace(/^the\s+/i, '').replace(/\s+famil(y|ies)$/i, ''); onChange({ id: null, name: `${s} family`, surname: s }); setOpen(false); }} className="w-full rounded-lg px-3 py-2 text-left text-[15px] text-navy hover:bg-ivory">
                Add &ldquo;{term}&rdquo; (not registered yet)
              </button>
            </li>
          )}
          {!hits.length && !allowFree && <li className="px-3 py-2 text-[15px] text-ink-soft">{notListed ?? 'No registered family by that name.'}</li>}
        </ul>
      )}
    </div>
  );
}
