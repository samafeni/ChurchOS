'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, CornerDownLeft, User } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SearchEntry {
  label: string;
  href: string;
  group: string;
  keywords?: string;
}

interface PersonHit {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
}

interface Props {
  entries: SearchEntry[];
  // Admin only: also look people up by name, email or phone.
  searchPeople?: (q: string) => Promise<PersonHit[]>;
  placeholder?: string;
  className?: string;
  tone?: 'light' | 'dark';
  // Only one search box on a page should answer Ctrl/⌘+K.
  hotkey?: boolean;
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, ' ');

// Every word typed must appear somewhere in the label, group or keywords.
function score(entry: SearchEntry, words: string[]): number {
  const label = norm(entry.label);
  const hay = `${label} ${norm(entry.group)} ${norm(entry.keywords ?? '')}`;
  if (!words.every((w) => hay.includes(w))) return 0;
  return words.reduce((n, w) => n + (label.startsWith(w) ? 3 : label.includes(w) ? 2 : 1), 0);
}

// "Find anything" box: type what you are looking for (e.g. "add contact")
// and jump straight there. Opens with the button or Ctrl/⌘+K.
export function CommandSearch({ entries, searchPeople, placeholder = 'Search', className, tone = 'light', hotkey = true }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [people, setPeople] = useState<PersonHit[]>([]);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!hotkey) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hotkey]);

  useEffect(() => {
    if (open) {
      setQ('');
      setPeople([]);
      setActive(0);
      setTimeout(() => input.current?.focus(), 0);
    }
  }, [open]);

  const words = norm(q).split(/\s+/).filter(Boolean);
  const pages = useMemo(() => {
    if (!words.length) return entries.slice(0, 8);
    return entries
      .map((e) => ({ e, s: score(e, words) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 8)
      .map((x) => x.e);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, q]);

  useEffect(() => {
    if (!searchPeople || q.trim().length < 2) return setPeople([]);
    const timer = setTimeout(() => {
      searchPeople(q.trim())
        .then((hits) => setPeople(hits.slice(0, 5)))
        .catch(() => setPeople([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [q, searchPeople]);

  const results: { key: string; label: string; sub: string; href: string; person?: boolean }[] = [
    ...pages.map((p) => ({ key: p.href + p.label, label: p.label, sub: p.group, href: p.href })),
    ...people.map((p) => ({ key: p.id, label: `${p.firstName} ${p.lastName}`, sub: p.email ?? 'Person', href: `/admin/people/${p.id}`, person: true })),
  ];

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router],
  );

  function onInputKey(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault();
      go(results[active].href);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'flex items-center gap-2 rounded-xl border px-3 py-2 text-[15px]',
          tone === 'light' ? 'border-ivory-line bg-white text-ink-soft hover:border-brass' : 'border-white/20 bg-white/10 text-ivory hover:bg-white/15',
          className,
        )}
        aria-label="Search"
      >
        <Search className="h-4 w-4" aria-hidden />
        <span className="hidden sm:inline">{placeholder}</span>
        <kbd className="ml-2 hidden rounded border border-current/20 px-1.5 text-[12px] opacity-70 md:inline">⌘K</kbd>
      </button>

      {open && (
        <div className="fixed inset-0 z-[90] flex items-start justify-center bg-midnight/40 px-4 pt-[12vh]" onMouseDown={() => setOpen(false)}>
          <div
            role="dialog"
            aria-label="Search"
            className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-ivory-line px-4">
              <Search className="h-5 w-5 text-ink-soft" aria-hidden />
              <input
                ref={input}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onInputKey}
                placeholder={searchPeople ? 'Search pages, actions or people…' : 'Search pages and actions…'}
                className="h-14 flex-1 bg-transparent text-[18px] text-ink placeholder:text-ink-faint focus:outline-none"
                aria-label="Search"
              />
              <kbd className="rounded border border-ivory-line px-1.5 text-[12px] text-ink-soft">Esc</kbd>
            </div>
            <ul className="max-h-[50vh] overflow-y-auto py-2" role="listbox">
              {results.length === 0 && <li className="px-4 py-6 text-center text-[15px] text-ink-soft">Nothing found. Try another word.</li>}
              {results.map((r, i) => (
                <li key={r.key} role="option" aria-selected={i === active}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(r.href)}
                    className={cn('flex w-full items-center gap-3 px-4 py-2.5 text-left', i === active ? 'bg-ivory' : '')}
                  >
                    {r.person ? <User className="h-4 w-4 text-ink-soft" aria-hidden /> : <Search className="h-4 w-4 text-ink-faint" aria-hidden />}
                    <span className="flex-1">
                      <span className="block text-[16px] font-medium text-midnight">{r.label}</span>
                      <span className="block text-[13px] text-ink-soft">{r.sub}</span>
                    </span>
                    {i === active && <CornerDownLeft className="h-4 w-4 text-ink-soft" aria-hidden />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
