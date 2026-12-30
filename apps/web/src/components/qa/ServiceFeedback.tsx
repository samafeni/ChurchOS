'use client';

import { useEffect, useState } from 'react';
import { Heart, Star } from 'lucide-react';
import { Button, Spinner } from '@/components/ui';
import { apiFetch, authedFetch, ApiError } from '@/services/api-client';
import { cn } from '@/lib/utils';

const AREAS = [
  { key: 'welcome', label: 'Welcome and seating' },
  { key: 'worship', label: 'Worship' },
  { key: 'sound', label: 'Sound and screens' },
  { key: 'cleanliness', label: 'Cleanliness and comfort' },
  { key: 'timing', label: 'Starting and finishing on time' },
] as const;
type Key = (typeof AREAS)[number]['key'];
interface Open { open: boolean; serviceId?: string; name?: string; startsAt?: string; given?: boolean }

/**
 * "How was today's service?" Five quick 1-5 ratings and a comment. Signed in
 * (portal card) it uses the member's token; otherwise it's anonymous (QR on the screen).
 */
export function ServiceFeedback({ token, compact = false }: { token?: string | null; compact?: boolean }) {
  const [open, setOpen] = useState<Open | null>(null);
  const [ratings, setRatings] = useState<Partial<Record<Key, number>>>({});
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(!compact);

  useEffect(() => {
    const req = token ? authedFetch<Open>('/qa/feedback/open', token) : apiFetch<Open>('/qa/feedback/public/open');
    req.then(setOpen).catch(() => setOpen({ open: false }));
  }, [token]);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const body = JSON.stringify({ serviceId: open?.serviceId, ...ratings, comment });
      if (token) await authedFetch('/qa/feedback', token, { method: 'POST', body });
      else await apiFetch('/qa/feedback/public', { method: 'POST', body });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError && err.detail ? err.detail : 'Could not send. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!open) return compact ? null : <Spinner />;
  if (!open.open) return compact ? null : <p className="text-center text-lg text-ink-soft">Feedback opens at the start of each service. Thank you for wanting to help!</p>;
  if (compact && open.given && !done) return null;

  if (done) {
    return (
      <div className={cn('flex flex-col items-center gap-2 text-center', compact && 'rounded-xl border border-green-200 bg-green-50 p-4')}>
        <Heart className="h-8 w-8 fill-red-500 text-red-500" aria-hidden />
        <p className="font-display text-xl font-semibold text-ink">Thank you!</p>
        <p className="text-[15px] text-ink-soft">Your feedback helps every department serve better.</p>
      </div>
    );
  }

  const any = Object.values(ratings).some(Boolean);
  return (
    <div className={cn('flex flex-col gap-4', compact && 'rounded-xl border border-brass/30 bg-white p-4')}>
      <div>
        <p className="font-display text-xl font-semibold text-ink">How was today&apos;s service?</p>
        <p className="text-[15px] text-ink-soft">{open.name} · takes 30 seconds{token ? '' : ' · anonymous'}</p>
      </div>
      {compact && !expanded ? (
        <div><Button type="button" size="sm" intent="accent" onClick={() => setExpanded(true)}>Rate the service</Button></div>
      ) : (
        <>
          {AREAS.map((a) => (
            <div key={a.key} className="flex flex-col gap-1">
              <span className="text-[15px] font-medium text-ink">{a.label}</span>
              <div className="flex gap-1" role="radiogroup" aria-label={a.label}>
                {[1, 2, 3, 4, 5].map((v) => (
                  <button key={v} type="button" role="radio" aria-checked={ratings[a.key] === v} aria-label={`${v} out of 5`} onClick={() => setRatings((r) => ({ ...r, [a.key]: v }))} className="p-1">
                    <Star className={cn('h-8 w-8', (ratings[a.key] ?? 0) >= v ? 'fill-brass text-brass' : 'text-ink/25')} aria-hidden />
                  </button>
                ))}
              </div>
            </div>
          ))}
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={1000} placeholder="Anything we could do better, or that blessed you? (optional)" className="rounded-lg border border-ink/15 p-3 text-[15px]" />
          {error && <p className="text-[15px] text-red-700">{error}</p>}
          <div><Button type="button" onClick={send} disabled={busy || !any}>{busy ? 'Sending…' : 'Send feedback'}</Button></div>
        </>
      )}
    </div>
  );
}
