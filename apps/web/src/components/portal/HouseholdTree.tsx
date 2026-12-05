'use client';

import { Plus, Hourglass } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TreeAdult {
  id: string;
  firstName: string;
  lastName: string;
  role: string | null;
  isYou: boolean;
  photoUrl: string | null;
  pending?: boolean;
}
export interface TreeChild {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
}

export type Selected = { kind: 'adult'; id: string } | { kind: 'child'; id: string } | { kind: 'empty' } | null;

const ROLE: Record<string, string> = { HEAD: 'Head of household', SPOUSE: 'Partner', DEPENDENT: 'Adult family member' };
const TONES = ['bg-[#1B2A57]', 'bg-[#0B4D2C]', 'bg-[#8A5A12]', 'bg-[#6B2A45]', 'bg-[#2D5D7B]', 'bg-[#5B4A8B]'];

export const ageOf = (dob: string) => {
  const d = new Date(dob);
  const now = new Date();
  let a = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a--;
  return a;
};

function Avatar({ name, photo, tone, size, dashed }: { name: string; photo?: string | null; tone: string; size: 'lg' | 'md'; dashed?: boolean }) {
  const dim = size === 'lg' ? 'h-20 w-20 text-[26px]' : 'h-16 w-16 text-[21px]';
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo} alt="" className={cn(dim, 'rounded-full object-cover ring-4 ring-white shadow')} />;
  }
  return (
    <span className={cn(dim, 'flex items-center justify-center rounded-full font-display font-semibold text-white ring-4 ring-white shadow', tone, dashed && 'opacity-60')}>
      {initials}
    </span>
  );
}

// A picture of the household: the adults on top, the children below, and
// a dashed space for each person still to add. Tap anyone to see or change
// their details; tap a space to add someone.
export function HouseholdTree({
  adults,
  children,
  remaining,
  selected,
  onSelect,
}: {
  adults: TreeAdult[];
  children: TreeChild[];
  remaining: number;
  selected: Selected;
  onSelect: (s: Selected) => void;
}) {
  const node = (active: boolean) =>
    cn('group flex w-[112px] flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition', active ? 'bg-white shadow-md ring-2 ring-brass' : 'hover:bg-white/70');
  const empties = Array.from({ length: Math.min(remaining, 8) });

  return (
    <div className="overflow-x-auto">
      <div className="mx-auto flex min-w-fit flex-col items-center px-2 py-4">
        <div className="flex flex-wrap justify-center gap-3">
          {adults.map((a, i) => (
            <button key={a.id} type="button" onClick={() => onSelect({ kind: 'adult', id: a.id })} className={node(selected?.kind === 'adult' && selected.id === a.id)}>
              <span className="relative">
                <Avatar name={`${a.firstName} ${a.lastName}`} photo={a.photoUrl} tone={TONES[i % TONES.length]} size="lg" dashed={a.pending} />
                {a.pending && (
                  <span className="absolute -bottom-1 -right-1 rounded-full bg-brass p-1 text-midnight" title="Invited, not yet joined">
                    <Hourglass className="h-3.5 w-3.5" aria-hidden />
                  </span>
                )}
              </span>
              <span className="text-[15px] font-semibold leading-tight text-midnight">
                {a.firstName}
                {a.isYou && <span className="font-normal text-ink-soft"> (you)</span>}
              </span>
              <span className="text-[12px] leading-tight text-ink-soft">{a.pending ? 'Invited' : a.role ? ROLE[a.role] ?? 'Adult' : 'Adult'}</span>
            </button>
          ))}
        </div>

        {(children.length > 0 || empties.length > 0) && (
          <>
            <span aria-hidden className="h-6 w-px bg-brass/50" />
            <span aria-hidden className="h-px bg-brass/50" style={{ width: `${Math.max(1, children.length + empties.length - 1) * 124}px`, maxWidth: '100%' }} />
            <div className="flex flex-wrap justify-center gap-3">
              {children.map((c, i) => (
                <div key={c.id} className="flex flex-col items-center">
                  <span aria-hidden className="h-4 w-px bg-brass/50" />
                  <button type="button" onClick={() => onSelect({ kind: 'child', id: c.id })} className={node(selected?.kind === 'child' && selected.id === c.id)}>
                    <Avatar name={`${c.firstName} ${c.lastName}`} tone={TONES[(i + adults.length) % TONES.length]} size="md" />
                    <span className="text-[15px] font-semibold leading-tight text-midnight">{c.firstName}</span>
                    <span className="text-[12px] leading-tight text-ink-soft">Child · {ageOf(c.dateOfBirth)}</span>
                  </button>
                </div>
              ))}
              {empties.map((_, i) => (
                <div key={`e${i}`} className="flex flex-col items-center">
                  <span aria-hidden className="h-4 w-px bg-brass/30" />
                  <button type="button" onClick={() => onSelect({ kind: 'empty' })} className={node(selected?.kind === 'empty' && i === 0)}>
                    <span className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-brass/70 text-brass-dark group-hover:bg-brass/10">
                      <Plus className="h-6 w-6" aria-hidden />
                    </span>
                    <span className="text-[15px] font-semibold leading-tight text-brass-dark">Add</span>
                    <span className="text-[12px] leading-tight text-ink-soft">to complete</span>
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
