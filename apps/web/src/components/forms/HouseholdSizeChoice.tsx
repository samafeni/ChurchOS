'use client';

import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

// 1, 2, 3 or 4+. Choosing 4+ shows a small counter for the exact number,
// which the household needs to know when everyone has been added.
export function HouseholdSizeChoice({ value, onChange }: { value: number | null; onChange: (n: number) => void }) {
  const big = value !== null && value >= 4;
  const pill = (active: boolean) =>
    cn('h-12 min-w-12 rounded-xl border px-4 text-[18px] font-semibold', active ? 'border-midnight bg-midnight text-ivory' : 'border-ivory-line bg-white text-midnight hover:border-brass');
  return (
    <div className="flex flex-wrap items-center gap-2">
      {[1, 2, 3].map((k) => (
        <button key={k} type="button" onClick={() => onChange(k)} aria-pressed={value === k} className={pill(value === k)}>
          {k}
        </button>
      ))}
      <button type="button" onClick={() => onChange(big ? value : 4)} aria-pressed={big} className={pill(big)}>
        4+
      </button>
      {big && (
        <span className="flex items-center gap-1 rounded-xl border border-ivory-line bg-white px-1" aria-label="Exact number of people">
          <button type="button" aria-label="Fewer people" onClick={() => onChange(Math.max(4, value - 1))} className="p-2 text-ink-soft hover:text-midnight">
            <Minus className="h-4 w-4" aria-hidden />
          </button>
          <span className="w-8 text-center text-[18px] font-semibold text-midnight" aria-live="polite">
            {value}
          </span>
          <button type="button" aria-label="More people" onClick={() => onChange(Math.min(20, value + 1))} className="p-2 text-ink-soft hover:text-midnight">
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        </span>
      )}
    </div>
  );
}
