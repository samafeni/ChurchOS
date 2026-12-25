'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { formatDmy } from '@/lib/format';
import { Container, Card, Button, Avatar, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { cn } from '@/lib/utils';

interface LeaderboardEntry {
  person: { id: string; firstName: string; lastName: string };
  count: number;
  referred?: { id: string; firstName: string; lastName: string; status: string; createdAt: string }[];
}

const STATUS: Record<string, string> = { VISITOR: 'Visitor', FIRST_TIMER: 'First timer', MEMBER: 'Member', WORKER: 'Worker', MINISTER: 'Minister', LEADER: 'Leader', INACTIVE: 'Inactive' };

export default function AdminReferralsPage() {
  const { portalFetch } = usePortalApi();
  const [period, setPeriod] = useState<'month' | 'all'>('all');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const data = await portalFetch<LeaderboardEntry[]>(`/referrals/leaderboard?period=${period}`);
    setLeaderboard(data);
  }, [portalFetch, period]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">Invitations: who has invited the most</h1>
        <div className="flex gap-2">
          <Button intent={period === 'month' ? 'primary' : 'secondary'} size="sm" onClick={() => setPeriod('month')}>
            This Month
          </Button>
          <Button intent={period === 'all' ? 'primary' : 'secondary'} size="sm" onClick={() => setPeriod('all')}>
            All Time
          </Button>
        </div>
      </div>

      {!leaderboard ? (
        <div className="flex justify-center py-16">
          <Spinner label="Loading leaderboard" />
        </div>
      ) : leaderboard.length === 0 ? (
        <EmptyState title="No referrals yet" description="Nobody has referred a new member in this period." />
      ) : (
        <Card className="overflow-hidden">
          <ul>
            {leaderboard.map((entry, index) => (
              <li key={entry.person.id} className={cn('border-b border-ink/5 last:border-0', index === 0 && 'bg-gold-50')}>
                <button
                  type="button"
                  onClick={() => setOpen(open === entry.person.id ? null : entry.person.id)}
                  aria-expanded={open === entry.person.id}
                  className="flex w-full items-center gap-4 p-4 text-left hover:bg-ink/[.02]"
                >
                  <span className="w-6 text-center font-display font-semibold text-ink-soft">{index + 1}</span>
                  <Avatar firstName={entry.person.firstName} lastName={entry.person.lastName} size="sm" />
                  <span className="flex-1 font-medium text-ink">{entry.person.firstName} {entry.person.lastName}</span>
                  <span className="flex items-center gap-1 font-display font-semibold text-navy underline-offset-4 hover:underline">
                    {entry.count} referred
                    <ChevronDown className={cn('h-4 w-4 transition', open === entry.person.id && 'rotate-180')} aria-hidden />
                  </span>
                </button>
                {open === entry.person.id && (
                  <ul className="mx-4 mb-4 divide-y divide-ink/5 rounded-lg border border-ink/10 bg-white">
                    {(entry.referred ?? []).map((p) => (
                      <li key={p.id}>
                        <Link href={`/admin/people/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-ink/[.03]">
                          <Avatar firstName={p.firstName} lastName={p.lastName} size="sm" />
                          <span className="flex-1 font-medium text-navy">{p.firstName} {p.lastName}</span>
                          <span className="text-sm text-ink-soft">{STATUS[p.status] ?? p.status} · joined {formatDmy(p.createdAt)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Container>
  );
}
